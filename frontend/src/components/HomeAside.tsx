import { Link } from "react-router-dom";
import Avatar from "./Avatar";
import FollowButton from "./FollowButton";
import SearchBox from "./SearchBox";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useSuggestions, useTrendingTags } from "../hooks/useSuggestions";

/** Right column on Home (wide screens): you, people to follow, hashtags. */
export default function HomeAside() {
  const { username, profile } = useCurrentUser();
  const { data: suggestions = [] } = useSuggestions();
  const { data: tags = [] } = useTrendingTags(5);

  return (
    <aside className="hidden w-[320px] shrink-0 pt-6 lg:block">
      <div className="sticky top-6 space-y-7">
        <SearchBox />
        <Link to="/myprofile" className="flex items-center gap-3">
          <Avatar src={profile?.profilePic} name={username} size={48} />
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold text-ink-deep">
              {username}
            </span>
            <span className="block truncate text-sm text-stone">
              {profile ? `${profile.followersCount} followers` : `@${username}`}
            </span>
          </span>
        </Link>

        {suggestions.length > 0 && (
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[15px] font-semibold text-steel">
                Suggested for you
              </h2>
              <Link
                to="/explore?tab=people"
                className="text-[13px] font-semibold text-ink-deep hover:text-steel"
              >
                See all
              </Link>
            </div>
            <ul className="space-y-3.5">
              {suggestions.slice(0, 5).map((person) => (
                <li key={person.id} className="flex items-center gap-3">
                  <Link to={`/user/${person.id}`}>
                    <Avatar
                      src={person.profilePic}
                      name={person.username}
                      size={40}
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/user/${person.id}`}
                      className="block truncate text-sm font-semibold text-ink-deep"
                    >
                      {person.username}
                    </Link>
                    <p className="truncate text-[13px] text-stone">
                      {person.followsYou
                        ? "Follows you"
                        : person.bio || "New here"}
                    </p>
                  </div>
                  <FollowButton
                    userId={person.id}
                    pending={!!person.isPending}
                    followed={!!person.followedNow}
                    link
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        {tags.length > 0 && (
          <section>
            <h2 className="mb-2.5 text-[15px] font-semibold text-steel">
              Popular hashtags
            </h2>
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <Link
                  key={t.tag}
                  to={`/tag/${encodeURIComponent(t.tag)}`}
                  className="rounded-full border border-hairline px-3 py-1 text-sm font-medium text-charcoal transition hover:border-primary/40 hover:text-primary-deep"
                  title={`${t.postCount} posts by ${t.peopleCount} ${t.peopleCount === 1 ? "person" : "people"}`}
                >
                  #{t.tag}
                </Link>
              ))}
            </div>
          </section>
        )}

        <p className="text-xs text-stone">
          © {new Date().getFullYear()} SocialMedia
        </p>
      </div>
    </aside>
  );
}
