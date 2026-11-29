import type { Post } from "../types/Home";
import { gradientFor } from "../utils/gradient";
import { tileFontSize } from "../utils/textTile";
import RichText from "./RichText";

/**
 * A text post rendered as a square tile in the author's signature gradient.
 * `interactive` keeps hashtags/mentions clickable (feed); grids pass false.
 */
export default function TextTile({
  post,
  interactive = true,
}: {
  post: Pick<Post, "content" | "username">;
  interactive?: boolean;
}) {
  const type =
    "text-balance text-center font-display font-bold leading-[1.08] tracking-[-0.02em] [overflow-wrap:anywhere]";
  return (
    <div
      className={`flex aspect-square w-full items-center justify-center overflow-hidden bg-gradient-to-br p-[9%] text-white [container-type:inline-size] ${gradientFor(post.username)}`}
    >
      <div
        style={{ fontSize: tileFontSize(post.content.length) }}
        className="w-full"
      >
        {interactive ? (
          <RichText
            text={post.content}
            className={type}
            linkClassName="underline decoration-white/50 underline-offset-[0.12em] hover:decoration-white"
          />
        ) : (
          <p className={`line-clamp-6 ${type}`}>{post.content}</p>
        )}
      </div>
    </div>
  );
}
