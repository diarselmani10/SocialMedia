import { Link } from "react-router-dom";
import Avatar from "./Avatar";
import { TrendingList } from "./RightSidebar";
import FollowButton from "./FollowButton";
import { useSuggestions } from "../hooks/useSuggestions";

/** Right column on Home (wide screens): trending hashtags and people to follow. */
export default function HomeAside() {
  const { data: suggestions = [] } = useSuggestions();

  return (
    <aside className="hidden w-[290px] shrink-0 lg:block">
      <div className="sticky top-[60px] space-y-4 py-5">
        <section className="overflow-hidden rounded-lg border border-hairline bg-surface">
          <h2 className="panel-label px-4 pb-1.5 pt-4">Trending this week</h2>
          <TrendingList limit={5} />
        </section>

        {suggestions.length > 0 && (
          <section className="rounded-lg border border-hairline bg-surface p-4">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="panel-label">Who to follow</h2>
              <Link
                to="/explore?tab=people"
                className="text-[13px] font-semibold text-primary-deep hover:underline"
              >
                See all
              </Link>
            </div>
            <ul className="space-y-3.5">
              {suggestions.slice(0, 4).map((person) => (
                <li key={person.id} className="flex items-center gap-3">
                  <Link to={`/user/${person.id}`}>
                    <Avatar
                      src={person.profilePic}
                      name={person.username}
                      size={38}
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/user/${person.id}`}
                      className="block truncate text-sm font-semibold text-ink-deep hover:underline"
                    >
                      {person.username}
                    </Link>
                    <p className="truncate text-xs text-steel">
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

        <p className="px-1 text-xs text-stone">
          © {new Date().getFullYear()} socialmedia
        </p>
      </div>
    </aside>
  );
}
