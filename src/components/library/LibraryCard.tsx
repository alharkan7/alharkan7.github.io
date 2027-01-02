import { BookOpen, Bookmark, Film, GitFork, LibraryBig, MessageCircle, Play } from "lucide-react";
import { useState } from "react";
import { librarySources, type LibraryResult } from "../../lib/library-types";
import "./library-cards.css";

export const sourceIcons = { videos: Film, bookmarks: Bookmark, stars: GitFork, readings: BookOpen, tweets: MessageCircle, ebooks: LibraryBig };

function youtubeThumbnail(url: string | null) {
  const id = url?.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})/)?.[1];
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null;
}

// Gives each book a stable cover.
const hash = (value: string) => Array.from(value).reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);

// Stored tweet text keeps X's HTML entities.
const decodeTweet = (text: string) => text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

export default function LibraryCard({ item, number, cited, coverUrl }: {
  item: LibraryResult;
  number?: number;
  cited?: boolean;
  coverUrl?: string | null;
}) {
  const { source, id, title, description, detail, url } = item;
  const [brokenImage, setBrokenImage] = useState(false);
  const Icon = sourceIcons[source];
  const label = librarySources.find((entry) => entry.id === source)?.label;
  const domain = url ? new URL(url).hostname.replace(/^www\./, "") : null;
  const link = (text: string) => url ? <a href={url} target="_blank" rel="noreferrer">{text}</a> : text;
  const badge = <span className="lc-badge"><Icon size={14} aria-hidden="true" />{number ? `[${number}] ` : ""}{label}</span>;

  const excerpt = item.descriptionHtml
    ? <div className="lc-excerpt" dangerouslySetInnerHTML={{ __html: item.descriptionHtml }} />
    : description && <p>{description}</p>;

  let content;
  if (source === "videos") {
    const thumbnail = brokenImage ? null : youtubeThumbnail(url);
    content = <>
      <div className="lc-thumbnail">
        {thumbnail && <img src={thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBrokenImage(true)} />}
        <span className="lc-play"><Play size={18} fill="currentColor" aria-hidden="true" /></span>
      </div>
      <div className="lc-body">{badge}<h3>{link(title)}</h3></div>
    </>;
  } else if (source === "stars") {
    const [owner, ...name] = title.split("/");
    content = <div className="lc-body">
      {badge}
      <h3>{name.length ? link(`${owner}/\u200b${name.join("/")}`) : link(title)}</h3>
      {excerpt}
      {detail && <footer><span className="lc-dot" />{detail}</footer>}
    </div>;
  } else if (source === "tweets") {
    // Search puts the tweet in the title. Ask puts it in the description.
    content = <div className="lc-body">
      {badge}
      <h3>{link(decodeTweet(description || title))}</h3>
      {domain && <footer>View post on {domain}</footer>}
    </div>;
  } else if (source === "ebooks") {
    const seed = hash(id);
    const plate = <div className="lc-plate">
      <h3>{link(title)}</h3>
      {detail && <p>{detail}</p>}
    </div>;
    content = coverUrl && !brokenImage ? <>
      <div className="lc-cover lc-cover-image">
        <img src={coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBrokenImage(true)} />
      </div>
      <div className="lc-cover-caption">{plate}</div>
    </> : <div className="lc-cover" data-pattern={seed % 4} data-shade={(seed >>> 3) % 4}>
      {badge}
      {plate}
    </div>;
  } else {
    content = <div className="lc-body">
      {badge}
      <h3>{link(title)}</h3>
      {excerpt}
      {domain && <footer>{domain}</footer>}
    </div>;
  }

  return <li id={number ? `source-${number}` : undefined} tabIndex={number ? -1 : undefined} data-cited={cited || undefined}><article className="lc" data-source={source}>{content}</article></li>;
}
