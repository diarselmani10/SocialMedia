import { Link } from "react-router-dom";
import Avatar from "./Avatar";
import FollowButton from "./FollowButton";
import { useSuggestions, useTrendingTags } from "../hooks/useSuggestions";

export function TrendingList({ limit = 6 }: { limit?: number }) {
  const { data: tags = [], isLoading } = useTrendingTags(limit);

  if (isLoading)
    return (
      <div className="space-y-3 px-4 pb-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-9 animate-pulse rounded-md bg-surface-soft"
          />
        ))}
      </div>
    );

  if (tags.length === 0)
    return (
      <p className="px-4 pb-4 text-sm text-steel">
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
            className="flex items-baseline gap-3 px-4 py-2 transition hover:bg-surface-soft"
          >
            <span className="w-6 shrink-0 text-sm font-bold tabular-nums text-stone">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold text-ink-deep">
                #{t.tag}
              </span>
              <span className="block text-[13px] text-stone">
                {t.postCount} {t.postCount === 1 ? "post" : "posts"} by{" "}
                {t.peopleCount} {t.peopleCount === 1 ? "person" : "people"}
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
    <aside className="hidden w-[300px] shrink-0 pl-6 lg:block">
      <div className="sticky top-[60px] space-y-4 py-5">
        {!hideTrending && (
          <section className="overflow-hidden rounded-lg border border-hairline bg-surface">
            <h2 className="panel-label px-4 pb-1.5 pt-4">Trending this week</h2>
            <TrendingList />
          </section>
        )}

        {suggestions.length > 0 && (
          <section className="overflow-hidden rounded-lg border border-hairline bg-surface">
            <h2 className="panel-label px-4 pb-1.5 pt-4">Who to follow</h2>
            <ul>
              {suggestions.slice(0, hideTrending ? 6 : 3).map((person) => (
                <li
                  key={person.id}
                  className="flex items-center gap-3 px-4 py-2.5"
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
                      className="block truncate text-[15px] font-semibold text-ink-deep hover:underline"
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
                    followed={!!person.followedNow}
                    compact
                  />
                </li>
              ))}
            </ul>
            <Link
              to="/explore?tab=people"
              className="block border-t border-hairline-soft px-4 py-3 text-sm font-semibold text-primary-deep transition hover:bg-surface-soft"
            >
              Show more
            </Link>
          </section>
        )}

        <p className="px-1 text-xs text-stone">
          © {new Date().getFullYear()} socialmedia
        </p>
      </div>
    </aside>
  );
}
