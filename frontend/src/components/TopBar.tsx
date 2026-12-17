import { NavLink } from "react-router-dom";
import { Plus } from "lucide-react";
import { LogoMark, Wordmark } from "./Logo";
import AccountMenu from "./AccountMenu";
import SearchBox from "./SearchBox";
import { BAR_ITEMS } from "./navItems";
import { useNavCounts } from "../hooks/useNavCounts";
import { useOpenComposer } from "../context/ComposerContext";

export function CountBadge({
  count,
  className = "",
}: {
  count: number;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={`flex h-[18px] min-w-[18px] items-center justify-center rounded bg-notice px-1 text-[11px] font-bold leading-none text-bar ${className}`}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

/** Navy bar across the top (tablet/desktop): logo, sections, search, new post, account. */
export default function TopBar() {
  const counts = useNavCounts();
  const openComposer = useOpenComposer();

  return (
    <header className="sticky top-0 z-40 hidden h-[60px] bg-bar text-white md:block">
      <div className="mx-auto flex h-full max-w-[1240px] items-center gap-4 px-5 lg:gap-7">
        <NavLink
          to="/"
          aria-label="socialmedia home"
          className="flex shrink-0 items-center gap-2.5"
        >
          <LogoMark />
          <span className="hidden lg:inline">
            <Wordmark light />
          </span>
        </NavLink>

        <nav aria-label="Main" className="flex h-full gap-1">
          {BAR_ITEMS.map(({ label, path, icon: Icon, badge }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              title={label}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 text-sm font-semibold transition-colors ${
                  isActive
                    ? "text-white shadow-[inset_0_-2px_0_#60a5fa]"
                    : "text-bar-text hover:text-white"
                }`
              }
            >
              <Icon size={18} strokeWidth={2} />
              <span className="hidden lg:inline">{label}</span>
              {badge && <CountBadge count={counts.total} />}
            </NavLink>
          ))}
        </nav>

        <div className="flex-1" />

        <div className="w-full max-w-[260px]">
          <SearchBox variant="bar" />
        </div>

        <button
          type="button"
          onClick={openComposer}
          className="btn-primary h-9 shrink-0 px-3.5 py-0"
        >
          <Plus size={18} strokeWidth={2.4} />
          <span className="hidden lg:inline">New post</span>
        </button>

        <AccountMenu variant="bar" />
      </div>
    </header>
  );
}
