import { Link, useSearchParams } from "react-router-dom";
import { Camera } from "lucide-react";
import Composer from "../components/Composer";
import PostCard from "../components/PostCard";
import FeedEnd from "../components/FeedEnd";
import PostSkeleton from "../components/PostSkeleton";
import SuggestionsCarousel from "../components/SuggestionsCarousel";
import Moments from "../components/Moments";
import HomeAside from "../components/HomeAside";
import AccountMenu from "../components/AccountMenu";
import { LogoMark } from "../components/Logo";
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
      className="inline-flex rounded-full bg-surface-soft p-1"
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
          className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
            feed === f.id
              ? "bg-surface text-ink-deep shadow-sm"
              : "text-steel hover:text-ink-deep"
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex w-full justify-center gap-16 lg:justify-start lg:pl-10 xl:pl-20">
      <div className="w-full min-w-0 max-w-[470px]">
        {/* Phone header: wordmark + account */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-hairline-soft bg-canvas/90 px-4 backdrop-blur-xl md:hidden">
          <span className="flex items-center gap-2 font-display text-[22px] font-extrabold tracking-[-0.03em] text-ink-deep">
            <LogoMark size={28} />
            SocialMedia
          </span>
          <AccountMenu variant="header" />
        </header>

        <div className="hidden pt-6 sm:block" />
        <Moments posts={moments} myId={myId} />

        <div className="flex items-center justify-between px-4 py-3 sm:px-0">
          {feedSwitch}
        </div>

        <div className="mb-2 hidden rounded-2xl border border-hairline-soft bg-surface px-4 py-3 transition focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15 sm:block">
          <Composer compact />
        </div>

        {list.isLoading ? (
          <PostSkeleton count={3} />
        ) : list.isError ? (
          <p className="alert-error m-4">
            Couldn't load posts. Check your connection and refresh.
          </p>
        ) : list.posts.length === 0 ? (
          feed === "following" ? (
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink-deep text-ink-deep">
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
