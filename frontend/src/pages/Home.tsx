import { Link, useSearchParams } from "react-router-dom";
import { Camera } from "lucide-react";
import Composer from "../components/Composer";
import PostCard from "../components/PostCard";
import FeedEnd from "../components/FeedEnd";
import PostSkeleton from "../components/PostSkeleton";
import SuggestionsCarousel from "../components/SuggestionsCarousel";
import Moments from "../components/Moments";
import HomeAside from "../components/HomeAside";
import HomeLeft from "../components/HomeLeft";
import AccountMenu from "../components/AccountMenu";
import { LogoMark, Wordmark } from "../components/Logo";
import { usePostList } from "../hooks/usePostList";
import { useAuth } from "../context/useAuth";
import { useQuery } from "@tanstack/react-query";
import api from "../Api";
import type { Post } from "../types/Home";

const FEEDS = [
  { id: "following", label: "Following" },
  { id: "discover", label: "Discover" },
] as const;

export default function Home() {
  const { user } = useAuth();
  const myId = Number(user?.userId);
  const [params, setParams] = useSearchParams();
  const feed = params.get("feed") === "discover" ? "discover" : "following";

  const following = usePostList(["posts"], "/post", feed === "following");
  const discover = usePostList(
    ["explorePosts"],
    "/post/explore",
    feed === "discover",
  );
  const list = feed === "following" ? following : discover;

  // Recent posts for the moments row come from their own endpoint, so rings
  // don't depend on how far the feed has been scrolled.
  const { data: moments = [] } = useQuery<Post[]>({
    queryKey: ["moments"],
    queryFn: async () => (await api.get("/post/moments")).data,
    staleTime: 60_000,
  });

  const feedSwitch = (
    <div
      role="tablist"
      aria-label="Feed"
      className="flex gap-6 border-b border-hairline px-4 sm:px-1"
    >
      {FEEDS.map((f) => (
        <button
          key={f.id}
          role="tab"
          aria-selected={feed === f.id}
          onClick={() => {
            setParams(f.id === "discover" ? { feed: "discover" } : {}, {
              replace: true,
            });
            window.scrollTo({ top: 0 });
          }}
          className={`py-2.5 text-sm transition ${
            feed === f.id
              ? "font-bold text-ink-deep shadow-[inset_0_-2px_0_var(--color-primary)]"
              : "font-medium text-steel hover:text-ink-deep"
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex w-full justify-center gap-6">
      <HomeLeft />
      <div className="w-full min-w-0 max-w-[600px] sm:pt-5">
        {/* Phone header: navy bar with the wordmark + account */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-bar px-4 md:hidden">
          <span className="flex items-center gap-2.5">
            <LogoMark size={26} />
            <Wordmark light />
          </span>
          <AccountMenu variant="bar" />
        </header>

        <div className="mb-4 hidden rounded-lg border border-hairline bg-surface px-4 py-3 transition focus-within:border-primary sm:block">
          <Composer compact />
        </div>

        {moments.length > 0 && (
          <div className="border-b border-hairline-soft bg-surface sm:mb-4 sm:rounded-lg sm:border sm:border-hairline sm:px-4">
            <Moments posts={moments} myId={myId} />
          </div>
        )}

        <div className="bg-surface sm:mb-4 sm:bg-transparent">{feedSwitch}</div>

        {list.isLoading ? (
          <PostSkeleton count={3} />
        ) : list.isError ? (
          <p className="alert-error m-4">
            Couldn't load posts. Check your connection and refresh.
          </p>
        ) : list.posts.length === 0 ? (
          feed === "following" ? (
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-ink-deep text-ink-deep">
                <Camera size={30} strokeWidth={1.6} />
              </span>
              <h2 className="font-display text-2xl font-bold tracking-tight">
                Your feed is empty
              </h2>
              <p className="max-w-xs text-[15px] text-steel">
                Follow people to see their photos and posts here.
              </p>
              <div className="mt-2 flex gap-2">
                <Link to="/explore?tab=people" className="btn-primary">
                  Find people
                </Link>
                <Link to="/?feed=discover" className="btn-ghost">
                  Browse Discover
                </Link>
              </div>
            </div>
          ) : (
            <p className="px-6 py-16 text-center text-steel">
              Nobody has posted yet. Share the first photo.
            </p>
          )
        ) : (
          list.posts.map((post, index) => (
            <div key={post.id}>
              <PostCard post={post} currentUserId={user?.userId} />
              {index === 1 && <SuggestionsCarousel />}
            </div>
          ))
        )}

        <FeedEnd
          hasNextPage={!!list.hasNextPage}
          isFetchingNextPage={list.isFetchingNextPage}
          fetchNextPage={() => list.fetchNextPage()}
          isEmpty={list.posts.length === 0}
        />
      </div>

      <HomeAside />
    </div>
  );
}
