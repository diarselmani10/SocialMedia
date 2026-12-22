import { Link } from "react-router-dom";
import Avatar from "./Avatar";
import FollowButton from "./FollowButton";
import SearchBox from "./SearchBox";
import { useSuggestions, useTrendingTags } from "../hooks/useSuggestions";

export function TrendingList({ limit = 6 }: { limit?: number }) {
  const { data: tags = [], isLoading } = useTrendingTags(limit);

  if (isLoading)
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-9 animate-pulse rounded-md bg-surface-strong"
          />
        ))}
      </div>
    );

  if (tags.length === 0)
    return (
      <p className="text-sm text-steel">
        Nothing trending yet. Add a hashtag like{" "}
        <span className="font-semibold text-primary-deep">#hello</span> to your
        next post.
      </p>
    );

  const most = Math.max(...tags.map((t) => t.peopleCount), 1);

  return (
    <ol className="space-y-4">
      {tags.map((t) => (
        <li key={t.tag}>
          <Link
            to={`/tag/${encodeURIComponent(t.tag)}`}
            className="group block"
            title={`${t.postCount} ${t.postCount === 1 ? "post" : "posts"}`}
          >
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[15px] font-semibold text-ink-deep group-hover:underline">
                #{t.tag}
              </span>
              <span className="shrink-0 text-[13px] text-steel">
                {t.peopleCount} {t.peopleCount === 1 ? "person" : "people"}
              </span>
            </span>
            {/* How this tag compares with the busiest one */}
            <span
              aria-hidden="true"
              className="mt-1.5 block h-1 rounded-sm bg-surface-strong"
            >
              <span
                className="block h-1 rounded-sm bg-primary"
                style={{ width: `${(t.peopleCount / most) * 100}%` }}
              />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Right column on wide screens: search, trending hashtags, people to follow. */
export default function RightSidebar({
  hideTrending = false,
}: {
  hideTrending?: boolean;
}) {
  const { data: suggestions = [] } = useSuggestions();

  return (
    <aside className="hidden w-[300px] shrink-0 bg-panel lg:block">
      <div className="sticky top-0 space-y-8 px-6 py-6">
        <SearchBox />

        {!hideTrending && (
          <section>
            <h2 className="mb-4 text-[17px]">Trending this week</h2>
            <TrendingList limit={4} />
          </section>
        )}

        {suggestions.length > 0 && (
          <section>
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-[17px]">People to follow</h2>
              <Link
                to="/explore?tab=people"
                className="text-[13px] font-semibold text-primary-deep hover:underline"
              >
                See all
              </Link>
            </div>
            <ul className="space-y-4">
              {suggestions.slice(0, hideTrending ? 6 : 3).map((person) => (
                <li key={person.id} className="flex items-center gap-3">
                  <Link
                    to={`/user/${person.id}`}
                    className="shrink-0"
                    aria-label={`${person.username}'s profile`}
                  >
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
                    <p className="truncate text-[13px] text-steel">
                      {person.followsYou
                        ? "Follows you"
                        : person.bio || "New here"}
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
          </section>
        )}

        <p className="text-xs text-steel">
          © {new Date().getFullYear()} socialmedia
        </p>
      </div>
    </aside>
  );
}
