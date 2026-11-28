import { useSearchParams, Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import Page, { Tabs } from "../components/Page";
import Composer from "../components/Composer";
import PostCard from "../components/PostCard";
import FeedEnd from "../components/FeedEnd";
import PostSkeleton from "../components/PostSkeleton";
import SuggestionsCarousel from "../components/SuggestionsCarousel";
import { usePostList } from "../hooks/usePostList";
import { useAuth } from "../context/useAuth";

const FEEDS = [
  { id: "following", label: "Following" },
  { id: "discover", label: "Discover" },
];

export default function Home() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const feed = params.get("feed") === "discover" ? "discover" : "following";

  const following = usePostList(["posts"], "/post", feed === "following");
  const discover = usePostList(
    ["explorePosts"],
    "/post/explore",
    feed === "discover",
  );
  const list = feed === "following" ? following : discover;

  return (
    <Page
      title="Home"
      headerBelow={
        <Tabs
          tabs={FEEDS}
          active={feed}
          onChange={(id) => {
            setParams(id === "discover" ? { feed: "discover" } : {}, {
              replace: true,
            });
            window.scrollTo({ top: 0 });
          }}
        />
      }
    >
      <div className="hidden border-b border-hairline-soft px-4 py-3 sm:block">
        <Composer compact />
      </div>

      {list.isLoading ? (
        <PostSkeleton count={4} />
      ) : list.isError ? (
        <p className="alert-error m-4">
          Couldn't load posts. Please try again in a moment.
        </p>
      ) : list.posts.length === 0 ? (
        feed === "following" ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-deep">
              <Sparkles size={26} />
            </span>
            <h2 className="text-xl font-bold">Your feed is quiet</h2>
            <p className="max-w-xs text-sm text-steel">
              Follow people to see their posts here, or check out what everyone
              is sharing.
            </p>
            <div className="mt-2 flex gap-2">
              <Link to="/?feed=discover" className="btn-primary">
                Discover posts
              </Link>
              <Link to="/explore?tab=people" className="btn-ghost">
                Find people
              </Link>
            </div>
          </div>
        ) : (
          <p className="px-6 py-14 text-center text-steel">
            No posts yet. Be the first to share something!
          </p>
        )
      ) : (
        list.posts.map((post, index) => (
          <div key={post.id}>
            <PostCard post={post} currentUserId={user?.userId} />
            {/* Suggested people inside the feed on phones, where the right column isn't shown. */}
            {index === 2 && <SuggestionsCarousel />}
          </div>
        ))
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
