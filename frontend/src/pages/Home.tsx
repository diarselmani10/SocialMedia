import { Link, useSearchParams } from "react-router-dom";
import { Camera, Search } from "lucide-react";
import Composer from "../components/Composer";
import PostCard from "../components/PostCard";
import FeedEnd from "../components/FeedEnd";
import PostSkeleton from "../components/PostSkeleton";
import SuggestionsCarousel from "../components/SuggestionsCarousel";
import Moments from "../components/Moments";
import RightSidebar from "../components/RightSidebar";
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
    <div role="tablist" aria-label="Feed" className="flex gap-6">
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
          className={`py-3 text-[15px] transition ${
            feed === f.id
              ? "font-bold text-ink-deep shadow-[inset_0_-3px_0_var(--color-primary)]"
              : "font-medium text-steel hover:text-ink-deep"
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <div className="flex min-w-0 flex-1 justify-center md:px-7">
        <div className="w-full min-w-0 max-w-[660px] md:pt-6">
          {/* Phone header: black bar with the wordmark, search and account */}
          <header className="sticky top-0 z-30 flex h-14 items-center gap-1 bg-bar px-4 text-white md:hidden">
            <span className="flex flex-1 items-center gap-2.5">
              <LogoMark size={26} />
              <Wordmark light />
            </span>
            <Link
              to="/explore"
              aria-label="Search"
              className="flex h-11 w-11 items-center justify-center"
            >
              <Search size={22} />
            </Link>
            <AccountMenu variant="bar" />
          </header>

          <div className="mb-6 hidden items-end justify-between border-b border-hairline md:flex">
            <h1 className="pb-2 text-[30px] leading-tight tracking-[-0.025em]">
              Home
            </h1>
            {feedSwitch}
          </div>

          <div className="py-4 md:pb-6 md:pt-0">
            <Moments posts={moments} myId={myId} />
          </div>

          <div className="mb-6 hidden rounded-lg bg-panel py-3 pl-4 pr-3 md:block">
            <Composer compact />
          </div>

          <div className="mb-5 border-b border-hairline px-4 md:hidden">
            {feedSwitch}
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
                <PostCard
                  post={post}
                  currentUserId={user?.userId}
                  last={!list.hasNextPage && index === list.posts.length - 1}
                />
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
      </div>

      <RightSidebar />
    </>
  );
}
