import type { Post } from "../types/Home";

/** Text-only posts up to this length are shown as a square tile instead of a caption. */
export const TILE_MAX_LENGTH = 220;

export const isTextTile = (post: Pick<Post, "imageUrl" | "content">) =>
  !post.imageUrl &&
  post.content.trim().length > 0 &&
  post.content.length <= TILE_MAX_LENGTH;

/** Shorter posts get bigger type; sized relative to tile width (cqw) so one tile works everywhere. */
export function tileFontSize(length: number): string {
  if (length <= 40) return "12.5cqw";
  if (length <= 90) return "9.6cqw";
  if (length <= 150) return "7.8cqw";
  return "6.4cqw";
}
