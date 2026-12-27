BEGIN;

SET LOCAL lock_timeout = '5s';

-- Only hashes are stored. Insert a key's hash separately, never the key itself.
CREATE TABLE IF NOT EXISTS collection_enrichment.sync_keys (
    name TEXT PRIMARY KEY,
    key_sha256 TEXT NOT NULL CHECK (key_sha256 ~ '^[0-9a-f]{64}$')
);
ALTER TABLE collection_enrichment.sync_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON collection_enrichment.sync_keys FROM PUBLIC, anon, authenticated, service_role;

-- Make reading_list match Chrome while leaving unchanged rows, their IDs, and their article text alone.
CREATE OR REPLACE FUNCTION public.sync_reading_list(p_key TEXT, p_items JSONB, p_allow_removals BOOLEAN DEFAULT FALSE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_total INTEGER;
    v_existing INTEGER;
    v_missing INTEGER;
    v_added INTEGER;
    v_updated INTEGER;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM collection_enrichment.sync_keys
        WHERE name = 'reading_list'
          AND key_sha256 = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(coalesce(p_key, ''), 'UTF8')), 'hex')
    ) THEN
        RAISE EXCEPTION 'Invalid sync key' USING ERRCODE = '42501';
    END IF;
    IF p_items IS NULL OR pg_catalog.jsonb_typeof(p_items) <> 'array' OR pg_catalog.jsonb_array_length(p_items) > 5000 THEN
        RAISE EXCEPTION 'Expected an array of up to 5000 items' USING ERRCODE = '22023';
    END IF;
    PERFORM pg_catalog.pg_advisory_xact_lock(984217);

    DROP TABLE IF EXISTS pg_temp.incoming;
    CREATE TEMP TABLE incoming ON COMMIT DROP AS
    SELECT DISTINCT ON (i.url) i.url, i.title, coalesce(i.has_been_read, FALSE) AS has_been_read,
           i.creation_time, i.last_update_time
    FROM pg_catalog.jsonb_to_recordset(p_items)
        AS i(url TEXT, title TEXT, has_been_read BOOLEAN, creation_time NUMERIC, last_update_time NUMERIC)
    WHERE i.url ~* '^https?://'
    ORDER BY i.url, i.last_update_time DESC NULLS LAST;

    SELECT count(*) INTO v_total FROM pg_temp.incoming;
    SELECT count(*), count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM pg_temp.incoming i WHERE i.url = r.url))
    INTO v_existing, v_missing FROM public.reading_list r;
    -- Chrome can report a partial list while it is still starting or signing in.
    IF v_total = 0 OR (v_missing > greatest(25, v_existing / 4) AND NOT p_allow_removals) THEN
        RAISE EXCEPTION 'Refused to remove % of % items', v_missing, v_existing USING ERRCODE = '22023';
    END IF;

    DELETE FROM public.reading_list r WHERE NOT EXISTS (SELECT 1 FROM pg_temp.incoming i WHERE i.url = r.url);

    UPDATE public.reading_list r
    SET title = i.title, has_been_read = i.has_been_read, creation_time = i.creation_time::BIGINT,
        last_update_time = i.last_update_time::BIGINT, synced_at = pg_catalog.now()
    FROM pg_temp.incoming i
    WHERE r.url = i.url
      AND (r.title, r.has_been_read, r.creation_time, r.last_update_time)
          IS DISTINCT FROM (i.title, i.has_been_read, i.creation_time::BIGINT, i.last_update_time::BIGINT);
    GET DIAGNOSTICS v_updated = ROW_COUNT;

    INSERT INTO public.reading_list (url, title, has_been_read, creation_time, last_update_time, synced_at)
    SELECT i.url, i.title, i.has_been_read, i.creation_time::BIGINT, i.last_update_time::BIGINT, pg_catalog.now()
    FROM pg_temp.incoming i
    WHERE NOT EXISTS (SELECT 1 FROM public.reading_list r WHERE r.url = i.url);
    GET DIAGNOSTICS v_added = ROW_COUNT;

    RETURN pg_catalog.jsonb_build_object('total', v_total, 'added', v_added, 'updated', v_updated, 'removed', v_missing);
END;
$$;

REVOKE ALL ON FUNCTION public.sync_reading_list(TEXT, JSONB, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_reading_list(TEXT, JSONB, BOOLEAN) TO anon;

-- The public key can now only read the table.
DROP POLICY IF EXISTS "Allow public insert" ON public.reading_list;
DROP POLICY IF EXISTS "Allow public update" ON public.reading_list;
DROP POLICY IF EXISTS "Allow public delete" ON public.reading_list;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.reading_list FROM anon, authenticated;

COMMIT;
