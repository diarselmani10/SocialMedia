import { Link } from "react-router-dom";
import Avatar from "./Avatar";
import FollowButton from "./FollowButton";
import { useSuggestions } from "../hooks/useSuggestions";

/** Horizontal "Suggested for you" cards shown inside the feed on phones and tablets. */
export default function SuggestionsCarousel() {
  const { data: suggestions = [] } = useSuggestions();
  if (suggestions.length === 0) return null;

  return (
    <section className="border-b border-hairline-soft bg-surface py-4 sm:mb-4 sm:rounded-lg sm:border sm:border-hairline lg:hidden">
      <div className="mb-3 flex items-center justify-between px-4">
        <h2 className="panel-label">Suggested for you</h2>
        <Link
          to="/explore?tab=people"
          className="text-sm font-semibold text-primary-deep hover:underline"
        >
          See all
        </Link>
      </div>
      <div className="flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {suggestions.slice(0, 10).map((person) => (
          <div
            key={person.id}
            className="flex w-40 shrink-0 snap-start flex-col items-center gap-2 rounded-lg border border-hairline-soft p-4 text-center"
          >
            <Link
              to={`/user/${person.id}`}
              className="flex flex-col items-center gap-2"
            >
              <Avatar
                src={person.profilePic}
                name={person.username}
                size={64}
              />
              <span className="w-32 truncate text-sm font-bold text-ink-deep">
                {person.username}
              </span>
            </Link>
            <span className="h-4 text-xs text-stone">
              {person.followsYou ? "Follows you" : ""}
            </span>
            <FollowButton
              userId={person.id}
              pending={!!person.isPending}
              followed={!!person.followedNow}
              compact
            />
          </div>
        ))}
      </div>
    </section>
  );
}
