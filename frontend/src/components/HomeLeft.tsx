import { Link, NavLink } from "react-router-dom";
import Avatar from "./Avatar";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useNavCounts } from "../hooks/useNavCounts";

const SHORTCUTS = [
  { label: "Feed", to: "/", end: true },
  { label: "Discover", to: "/?feed=discover", end: false },
  { label: "Follow requests", to: "/notifications?tab=requests", end: false },
  { label: "Your profile", to: "/myprofile", end: false },
];

/** Left column on Home (wide screens): your card with counts, plus shortcuts. */
export default function HomeLeft() {
  const { username, profile } = useCurrentUser();
  const { requests } = useNavCounts();

  return (
    <aside className="hidden w-[250px] shrink-0 xl:block">
      <div className="sticky top-[60px] space-y-4 py-5">
        <section className="overflow-hidden rounded-lg border border-hairline bg-surface">
          <div className="h-12 bg-bar" />
          <div className="-mt-6 px-4 pb-4">
            <Link to="/myprofile" className="inline-block">
              <Avatar
                src={profile?.profilePic}
                name={username}
                size={52}
                className="ring-[3px] ring-surface"
              />
            </Link>
            <Link
              to="/myprofile"
              className="mt-2 block truncate font-bold text-ink-deep hover:underline"
            >
              {username}
            </Link>
            <p className="truncate text-[13px] text-steel">@{username}</p>
            {profile && (
              <dl className="mt-3.5 grid grid-cols-3 gap-1 text-center">
                {[
                  ["Posts", profile.postsCount],
                  ["Followers", profile.followersCount],
                  ["Following", profile.followingCount],
                ].map(([label, n]) => (
                  <div key={label}>
                    <dd className="font-bold tabular-nums text-ink-deep">
                      {Number(n).toLocaleString()}
                    </dd>
                    <dt className="text-xs text-steel">{label}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>

        <nav aria-label="Shortcuts" className="flex flex-col gap-0.5">
          {SHORTCUTS.map((s) => (
            <NavLink
              key={s.label}
              to={s.to}
              end={s.end}
              className="flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-charcoal transition hover:bg-surface-strong/60"
            >
              {s.label}
              {s.label === "Follow requests" && requests > 0 && (
                <span className="text-steel">{requests}</span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </aside>
  );
}
