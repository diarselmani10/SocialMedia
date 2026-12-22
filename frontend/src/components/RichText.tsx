import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";

// Same hashtag rule as the backend (Helpers/Hashtags.cs): letters, digits, "_",
// at least one letter, not glued to a preceding word character.
const TOKEN =
  /(https?:\/\/[^\s<>"]+)|(^|[^\p{L}\p{N}_])#([\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*)|(^|[^\p{L}\p{N}_.@])@([\p{L}\p{N}_.]*[\p{L}\p{N}_])/gu;
const TRAILING_PUNCTUATION = /[.,!?;:)\]'"]+$/;

const linkClass = "font-semibold text-primary-deep hover:underline";

function shortUrl(url: string): string {
  const bare = url.replace(/^https?:\/\/(www\.)?/, "");
  return bare.length > 40 ? `${bare.slice(0, 38)}…` : bare;
}

/** Renders post text with clickable #hashtags, @mentions and links. Never uses innerHTML. */
export default function RichText({
  text,
  className = "",
  as: Tag = "p",
  linkClassName = linkClass,
}: {
  text: string;
  className?: string;
  /** "span" to flow inline after a username (captions). */
  as?: "p" | "span";
  linkClassName?: string;
}) {
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;

  for (const match of text.matchAll(TOKEN)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));

    const [whole, url, tagPrefix, tag, mentionPrefix, mention] = match;
    if (url) {
      const trailing = url.match(TRAILING_PUNCTUATION)?.[0] ?? "";
      const clean = url.slice(0, url.length - trailing.length);
      parts.push(
        <a
          key={key++}
          href={clean}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          className={linkClassName}
        >
          {shortUrl(clean)}
        </a>,
        trailing,
      );
    } else if (tag !== undefined) {
      parts.push(tagPrefix);
      if (tag.length > 50) parts.push(`#${tag}`);
      else
        parts.push(
          <Link
            key={key++}
            to={`/tag/${encodeURIComponent(tag)}`}
            className={linkClassName}
          >
            #{tag}
          </Link>,
        );
    } else if (mention !== undefined) {
      parts.push(
        mentionPrefix,
        <Link
          key={key++}
          to={`/u/${encodeURIComponent(mention)}`}
          className={linkClassName}
        >
          @{mention}
        </Link>,
      );
    } else {
      parts.push(whole);
    }
    last = start + whole.length;
  }
  if (last < text.length) parts.push(text.slice(last));

  return (
    <Tag className={`whitespace-pre-wrap break-words ${className}`}>
      {parts.map((part, i) => (
        <Fragment key={i}>{part}</Fragment>
      ))}
    </Tag>
  );
}
