import { useParams } from "react-router-dom";
import { Hash } from "lucide-react";
import Page from "../components/Page";
import PostCard from "../components/PostCard";
import FeedEnd from "../components/FeedEnd";
import PostSkeleton from "../components/PostSkeleton";
import { usePostList } from "../hooks/usePostList";
import { useAuth } from "../context/useAuth";

export default function TagPage() {
  const { tag = "" } = useParams<{ tag: string }>();
  const { user } = useAuth();
  const list = usePostList(
    ["tagPosts", tag.toLowerCase()],
    `/post/tag/${encodeURIComponent(tag)}`,
    !!tag,
  );

  return (
    <Page title={`#${tag}`} subtitle="Posts with this hashtag" back>
      {list.isLoading ? (
        <PostSkeleton count={3} />
      ) : list.isError ? (
        <p className="alert-error m-4">
          That doesn't look like a valid hashtag.
        </p>
      ) : list.posts.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary-soft text-primary-deep">
            <Hash size={26} />
          </span>
          <h2 className="text-xl font-bold">No posts with #{tag} yet</h2>
          <p className="max-w-xs text-sm text-steel">
            Be the first — include #{tag} in your next post.
          </p>
        </div>
      ) : (
        <div className="pt-5">
          {list.posts.map((post, i) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={user?.userId}
              last={!list.hasNextPage && i === list.posts.length - 1}
            />
          ))}
        </div>
      )}
      <FeedEnd
        hasNextPage={!!list.hasNextPage}
        isFetchingNextPage={list.isFetchingNextPage}
        fetchNextPage={() => list.fetchNextPage()}
        isEmpty={list.posts.length === 0}
      />
    </Page>
  );
}
