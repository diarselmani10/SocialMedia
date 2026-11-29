import {
  useInfiniteQuery,
  type InfiniteData,
  type QueryKey,
} from "@tanstack/react-query";
import api from "../Api";
import type { Post } from "../types/Home";

export const POSTS_PAGE_SIZE = 20;

export type PostPages = InfiniteData<Post[], number | undefined>;
export type CachedPosts = PostPages | Post[] | Post;

/**
 * Every query that holds posts. Prefix matching means ["userPosts"] also covers
 * ["userPosts", 4], ["userPosts", 4, "media"], and ["post"] covers ["post", 12].
 */
export const POST_QUERY_KEYS: QueryKey[] = [
  ["posts"],
  ["explorePosts"],
  ["userPosts"],
  ["tagPosts"],
  ["post"],
  ["moments"],
];

/**
 * Loads a list of posts page by page from the API's cursor pagination
 * (`?beforeId=<last post id>&limit=N`). Returns the flattened list plus
 * the usual infinite-query controls.
 */
export function usePostList(
  queryKey: QueryKey,
  url: string,
  enabled = true,
  extraParams: Record<string, string | number | boolean> = {},
) {
  const query = useInfiniteQuery({
    queryKey,
    enabled,
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam }) => {
      const response = await api.get<Post[]>(url, {
        params: { ...extraParams, beforeId: pageParam, limit: POSTS_PAGE_SIZE },
      });
      return response.data;
    },
    // A short page means we've reached the end.
    getNextPageParam: (lastPage) =>
      lastPage.length < POSTS_PAGE_SIZE
        ? undefined
        : lastPage[lastPage.length - 1].id,
  });

  const posts = query.data?.pages.flat() ?? [];
  return { ...query, posts };
}

/**
 * Apply `updater` to the posts in a cached query, whatever its shape:
 * a paged list, a plain array, or a single post (the post detail page).
 */
export function mapCachedPosts(
  old: CachedPosts | undefined,
  updater: (posts: Post[]) => Post[],
): CachedPosts | undefined {
  if (!old) return old;
  if (Array.isArray(old)) return updater(old);
  if ("pages" in old)
    return { ...old, pages: old.pages.map((page) => updater(page)) };
  // A single post: keep it if the updater filtered it out (we navigate away on delete).
  return updater([old])[0] ?? old;
}
