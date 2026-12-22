import { Link, useSearchParams } from "react-router-dom";
import { Users } from "lucide-react";
import Page, { Tabs } from "../components/Page";
import SearchBox from "../components/SearchBox";
import ExploreMosaic from "../components/ExploreMosaic";
import Avatar from "../components/Avatar";
import FollowButton from "../components/FollowButton";
import { TrendingList } from "../components/RightSidebar";
import { useSuggestions } from "../hooks/useSuggestions";

const TABS = [
  { id: "posts", label: "Posts" },
  { id: "trending", label: "Hashtags" },
  { id: "people", label: "People" },
];

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("tab");
  const tab = raw === "people" || raw === "trending" ? raw : "posts";
  const { data: people = [], isLoading } = useSuggestions();

  return (
    <Page
      title="Explore"
      hideTrending
      headerBelow={
        <>
          <div className="px-4 pb-2 lg:hidden">
            <SearchBox />
          </div>
          <Tabs
            tabs={TABS}
            active={tab}
            onChange={(id) =>
              setParams(id === "posts" ? {} : { tab: id }, { replace: true })
            }
          />
        </>
      }
    >
      {tab === "posts" ? (
        <ExploreMosaic />
      ) : tab === "trending" ? (
        <section className="px-4 pt-5">
          <p className="pb-5 text-sm text-steel">
            Hashtags people are using right now
          </p>
          <TrendingList limit={20} />
        </section>
      ) : isLoading ? (
        <div className="space-y-3 p-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-lg bg-surface-soft"
            />
          ))}
        </div>
      ) : people.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary-soft text-primary-deep">
            <Users size={26} />
          </span>
          <h2 className="text-xl font-bold">You follow everyone!</h2>
          <p className="text-sm text-steel">
            New people will show up here when they join.
          </p>
        </div>
      ) : (
        <ul>
          {people.map((person) => (
            <li
              key={person.id}
              className="flex items-center gap-3 border-b border-hairline-soft px-4 py-3"
            >
              <Link
                to={`/user/${person.id}`}
                className="shrink-0"
                aria-label={`${person.username}'s profile`}
              >
                <Avatar
                  src={person.profilePic}
                  name={person.username}
                  size={48}
                />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/user/${person.id}`}
                  className="block truncate font-bold text-ink-deep hover:underline"
                >
                  {person.username}
                </Link>
                <p className="flex items-center gap-2 text-sm text-stone">
                  <span className="truncate">@{person.username}</span>
                  {person.followsYou && (
                    <span className="shrink-0 rounded-md bg-surface-soft px-1.5 py-0.5 text-[11px] font-semibold text-steel">
                      Follows you
                    </span>
                  )}
                </p>
                {person.bio && (
                  <p className="mt-0.5 line-clamp-2 text-[15px] text-ink">
                    {person.bio}
                  </p>
                )}
              </div>
              <FollowButton
                userId={person.id}
                pending={!!person.isPending}
                followed={!!person.followedNow}
              />
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
