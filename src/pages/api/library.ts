import type { APIRoute } from "astro";
import { findSimilarItems } from "../../lib/library-ai.server";
import postgres from "postgres";
import { bookWorkCtes, safeBookCover } from "../../lib/books.server";
import { getDatabase, safeLink } from "../../lib/collection-db.server";
import { librarySources, type LibraryResult } from "../../lib/library-types";
import { HIDDEN_SUBSTR, tweetPublicUrl } from "../../lib/tweets-query";

export const prerender = false;

const pageSize = 18;
const maxOffset = 900;
const headers = { "Cache-Control": "private, no-store" };
const sourceIds = librarySources.map(({ id }) => id);
export const GET: APIRoute = async ({ url }) => {
  const query = (url.searchParams.get("q") ?? "").trim();
  const types = url.searchParams.getAll("type");
  const offset = Number(url.searchParams.get("offset") ?? 0);
  if (query.length > 160 || types.some((type) => !sourceIds.some((id) => id === type))
    || !Number.isInteger(offset) || offset < 0 || offset > maxOffset) {
    return Response.json({ error: "Invalid search parameters." }, { status: 400, headers });
  }

  try {
    const sources = types.length ? sourceIds.filter((id) => types.includes(id)) : sourceIds;
    // Quotes, exclusions and OR ask for exact keyword behavior.
    const similar = query && !/"|(^|\s)-\S|\sOR\s/.test(query) ? await findSimilarItems(query, sources) : [];
    const database = getDatabase();
    const rows = sources.length ? await database.begin("read only", async (sql) => {
      // Usually about 1 second, but the first query after a quiet period can take several.
      await sql`SET LOCAL statement_timeout = '10s'`;
      return sql<LibraryResult[]>`
        WITH ${bookWorkCtes(sources.includes("ebooks"))}, items AS (
          SELECT 'videos' AS source, v.id::text AS id, v.title,
            NULL::text AS description, v.video_owner_channel_title AS detail, v.url,
            NULL::text AS body, NULL::tsvector AS body_search, v.published_at AS date
          FROM public.liked_videos v
          WHERE 'videos' = ANY(${sources}::text[]) AND v.title <> 'Private video'
          UNION ALL
          SELECT 'bookmarks', b.id::text, b.name, e.page_description, NULL, b.url,
            e.page_title, NULL, b.created_at
          FROM collection_enrichment.chrome_bookmarks_sources s
          JOIN public.chrome_bookmarks b ON b.id = s.item_id
          LEFT JOIN collection_enrichment.chrome_bookmarks e ON e.item_id = s.item_id AND e.source_key = s.source_key
          WHERE 'bookmarks' = ANY(${sources}::text[])
          UNION ALL
          SELECT 'stars', s.repo_id::text, s.full_name, s.description, s.language, s.html_url,
            NULL, CASE WHEN e.repository_public IS TRUE THEN e.readme_search END,
            s.starred_at
          FROM public.github_stars s
          LEFT JOIN collection_enrichment.github_stars e ON e.item_id = s.repo_id
            AND e.source_key = json_build_array(s.full_name, s.html_url)::text
          WHERE 'stars' = ANY(${sources}::text[]) AND s.is_public IS DISTINCT FROM FALSE
          UNION ALL
          SELECT 'readings', r.id::text, coalesce(nullif(r.title, ''), e.page_title, r.url),
            e.page_description, NULL, r.url, NULL, e.article_search, r.created_at
          FROM public.reading_list r
          LEFT JOIN collection_enrichment.reading_list e ON e.item_id = r.id AND e.source_key = r.url
          WHERE 'readings' = ANY(${sources}::text[])
          UNION ALL
          SELECT 'tweets', t.id, left(t.text, 134) || CASE WHEN length(t.text) > 134 THEN '…' ELSE '' END,
            NULL, NULL, NULL, t.text, NULL, t.created_at
          FROM public.x_tweets t
          WHERE 'tweets' = ANY(${sources}::text[]) AND (t.is_like OR t.is_bookmark OR t.is_retweet)
            AND strpos(lower(t.text), lower(${HIDDEN_SUBSTR})) = 0
          UNION ALL
          SELECT 'ebooks', e.id::text, e.title, e.description, array_to_string(e.authors, ', '),
            e.metadata_url, concat_ws(' ', e.subtitle, array_to_string(e.subjects, ' '), e.isbn13, e.publisher),
            NULL, e.created_at
          FROM public.ebooks e
          WHERE 'ebooks' = ANY(${sources}::text[])
        ), parsed AS MATERIALIZED (
          -- Titles count most, then descriptions, then body text. Slugs such as owner/repo are also split into words.
          SELECT i.*, CASE WHEN ${query} <> '' THEN
              setweight(to_tsvector('simple', i.title || ' ' || translate(i.title, '/-_.', '    ')), 'A') END AS title_search,
            CASE WHEN ${query} <> '' THEN setweight(to_tsvector('simple', concat_ws(' ', i.description, i.detail)), 'B')
              || to_tsvector('simple', coalesce(i.body, '')) || coalesce(i.body_search, ''::tsvector) END AS text_search,
            CASE WHEN ${query} <> '' THEN websearch_to_tsquery('simple', ${query}) END AS terms
          FROM items i WHERE nullif(btrim(i.title), '') IS NOT NULL
        ), matches AS (
          SELECT p.source, p.id, p.title, p.description, p.detail, p.url, p.date, p.title_search || p.text_search AS search, p.terms, s.position AS semantic_position,
            CASE WHEN ${query} = '' THEN 0
              WHEN lower(p.title) = lower(${query}) THEN 4
              WHEN p.title_search @@ phraseto_tsquery('simple', ${query}) THEN 3
              WHEN (p.title_search || p.text_search) @@ p.terms THEN 2
              WHEN strpos(lower(concat_ws(' ', p.title, p.description, p.detail, p.url)), lower(${query})) > 0 THEN 1
              ELSE -1 END AS tier
          FROM parsed p
          LEFT JOIN unnest(${similar}::text[]) WITH ORDINALITY AS s(key, position)
            ON s.key = p.source || '--' || p.id || '.md'
        ), work_matches AS (
          -- Match against every file (including its own ISBN, description, and semantic index key).
          -- Collapse matching copies to their canonical work before assigning ranks or paging.
          SELECT m.source, coalesce(w.id::text, m.id) AS id,
            coalesce(w.title, m.title) AS title, m.description,
            coalesce(array_to_string(w.authors, ', '), m.detail) AS detail,
            coalesce(w.metadata_url, m.url) AS url, w.cover_url,
            coalesce(w.newest_copy, m.date) AS date, m.search, m.terms, m.tier,
            CASE WHEN c.work_key IS NOT NULL THEN min(m.semantic_position) OVER (PARTITION BY c.work_key)
              ELSE m.semantic_position END AS semantic_position,
            CASE WHEN c.work_key IS NOT NULL THEN row_number() OVER (
              PARTITION BY c.work_key ORDER BY m.tier DESC,
                CASE WHEN m.tier > 0 THEN ts_rank(m.search, m.terms, 1) END DESC NULLS LAST,
                m.semantic_position NULLS LAST, m.date DESC NULLS LAST, m.id DESC
            ) ELSE 1 END AS match_rank
          FROM matches m
          LEFT JOIN book_ranked c ON m.source = 'ebooks' AND c.id::text = m.id
          LEFT JOIN book_ranked w ON w.work_key = c.work_key AND w.copy_rank = 1
          WHERE m.tier >= 0 OR m.semantic_position IS NOT NULL
        ), ordered AS (
          SELECT source, id, title, description, detail, url, cover_url, date, tier, semantic_position, row_number() OVER (PARTITION BY source ORDER BY date DESC NULLS LAST, id DESC) AS source_position,
            row_number() OVER (ORDER BY tier DESC, CASE WHEN tier > 0 THEN ts_rank(search, terms, 1) END DESC NULLS LAST, date DESC NULLS LAST, source, id DESC) AS keyword_position
          FROM work_matches WHERE match_rank = 1
        )
        SELECT source, id, title, left(description, 320) AS description, detail, url, cover_url AS "coverUrl"
        FROM ordered
        -- Title matches come first. Reciprocal rank fusion then blends the remaining keyword and semantic orders.
        ORDER BY CASE WHEN ${query} = '' THEN source_position END, greatest(tier, 2) DESC,
          CASE WHEN tier >= 0 THEN 1.0 / (60 + keyword_position) ELSE 0 END
            + coalesce(1.0 / (60 + semantic_position), 0) DESC,
          date DESC NULLS LAST, source, id DESC
        LIMIT ${pageSize + 1} OFFSET ${offset}
      `;
    }) : [];

    const results = rows.slice(0, pageSize).map((row) => ({
      ...row,
      url: row.source === "tweets" ? tweetPublicUrl(row.id) : safeLink(row.url),
      coverUrl: row.source === "ebooks" ? safeBookCover(row.coverUrl ?? null) : null,
    }));
    return Response.json({ results, hasNext: rows.length > pageSize && offset + pageSize <= maxOffset }, { headers });
  } catch (error) {
    console.error("Library search failed", error instanceof postgres.PostgresError
      ? `${error.code}: ${error.message}` : error instanceof Error ? error.name : "Unknown error");
    return Response.json({ error: "The library is temporarily unavailable." }, { status: 503, headers });
  }
};
