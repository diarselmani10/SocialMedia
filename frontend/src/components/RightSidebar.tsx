import { Link } from "react-router-dom";
import { TrendingUp } from "lucide-react";
import Avatar from "./Avatar";
import SearchBox from "./SearchBox";
import FollowButton from "./FollowButton";
import { useSuggestions, useTrendingTags } from "../hooks/useSuggestions";

export function TrendingList({ limit = 6 }: { limit?: number }) {
  const { data: tags = [], isLoading } = useTrendingTags(limit);

  if (isLoading)
    return (
      <div className="space-y-3 px-5 pb-5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-9 animate-pulse rounded-xl bg-surface-soft"
          />
        ))}
      </div>
    );

  if (tags.length === 0)
    return (
      <p className="px-5 pb-5 text-sm text-steel">
        Nothing trending yet. Add a hashtag like{" "}
        <span className="font-semibold text-primary-deep">#hello</span> to your
        next post.
      </p>
    );

  return (
    <ol className="pb-2">
      {tags.map((t, i) => (
        <li key={t.tag}>
          <Link
            to={`/tag/${encodeURIComponent(t.tag)}`}
            className="flex items-baseline gap-3 px-5 py-2.5 transition hover:bg-surface-soft"
          >
            <span className="w-4 shrink-0 text-right text-sm text-stone">
              {i + 1}.
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-bold text-ink-deep">
                #{t.tag}
              </span>
              <span className="block text-[13px] text-stone">
                {t.peopleCount} {t.peopleCount === 1 ? "person" : "people"} ·{" "}
                {t.postCount} {t.postCount === 1 ? "post" : "posts"}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Right column on wide screens: search, trending hashtags, who to follow. */
export default function RightSidebar({
  hideTrending = false,
}: {
  hideTrending?: boolean;
}) {
  const { data: suggestions = [] } = useSuggestions();

  return (
    <aside className="hidden w-[320px] shrink-0 pl-6 lg:block xl:w-[350px] xl:pl-8">
      <div className="sticky top-0 space-y-4 pb-6 pt-2">
        <SearchBox />

        {!hideTrending && (
          <section className="overflow-hidden rounded-3xl border border-hairline-soft bg-surface">
            <h2 className="flex items-center gap-2 px-5 pb-2 pt-4 text-lg font-extrabold">
              <TrendingUp size={19} className="text-primary" /> Trending
            </h2>
            <TrendingList />
          </section>
        )}

        {suggestions.length > 0 && (
          <section className="overflow-hidden rounded-3xl border border-hairline-soft bg-surface">
            <h2 className="px-5 pb-1 pt-4 text-lg font-extrabold">
              Who to follow
            </h2>
            <ul>
              {suggestions.slice(0, hideTrending ? 6 : 3).map((person) => (
                <li
                  key={person.id}
                  className="flex items-center gap-3 px-5 py-2.5"
                >
                  <Link to={`/user/${person.id}`} className="shrink-0">
                    <Avatar
                      src={person.profilePic}
                      name={person.username}
                      size={42}
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/user/${person.id}`}
                      className="block truncate text-[15px] font-bold text-ink-deep hover:underline"
                    >
                      {person.username}
                    </Link>
                    <p className="truncate text-[13px] text-stone">
                      {person.followsYou
                        ? "Follows you"
                        : person.bio || `@${person.username}`}
                    </p>
                  </div>
                  <FollowButton
                    userId={person.id}
                    pending={!!person.isPending}
                    compact
                  />
                </li>
              ))}
            </ul>
            <Link
              to="/explore?tab=people"
              className="block px-5 py-3.5 text-[15px] font-semibold text-primary-deep transition hover:bg-surface-soft"
            >
              Show more
            </Link>
          </section>
        )}

        <p className="px-4 text-[13px] leading-6 text-stone">
          <Link to="/explore" className="hover:underline">
            Explore
          </Link>{" "}
          ·{" "}
          <Link to="/notifications" className="hover:underline">
            Notifications
          </Link>{" "}
          · © {new Date().getFullYear()} SocialMedia
        </p>
      </div>
    </aside>
  );
}
