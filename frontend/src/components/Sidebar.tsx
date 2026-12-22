import { NavLink } from "react-router-dom";
import { Plus } from "lucide-react";
import { LogoMark, Wordmark } from "./Logo";
import AccountMenu from "./AccountMenu";
import CountBadge from "./CountBadge";
import { NAV_ITEMS } from "./navItems";
import { useNavCounts } from "../hooks/useNavCounts";
import { useOpenComposer } from "../context/ComposerContext";

/** Black column on the left: icons only on tablets, icons + labels on wide screens. */
export default function Sidebar() {
  const counts = useNavCounts();
  const openComposer = useOpenComposer();

  return (
    <header className="sticky top-0 z-40 hidden h-dvh w-[76px] shrink-0 flex-col gap-6 border-r border-bar-line bg-bar px-3 pb-5 pt-6 text-white md:flex xl:w-[236px] xl:px-4">
      <NavLink
        to="/"
        aria-label="socialmedia home"
        className="flex items-center justify-center gap-3 xl:justify-start xl:px-3"
      >
        <LogoMark />
        <span className="hidden xl:inline">
          <Wordmark light />
        </span>
      </NavLink>

      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV_ITEMS.map(({ label, path, icon: Icon, badge }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
            title={label}
            aria-label={label}
            className={({ isActive }) =>
              `relative flex h-[46px] items-center justify-center gap-3.5 rounded-md text-base transition-colors xl:justify-start xl:px-3.5 ${
                isActive
                  ? "bg-bar-soft font-semibold text-white"
                  : "font-medium text-bar-text hover:bg-bar-soft/60 hover:text-white"
              }`
            }
          >
            <Icon size={21} strokeWidth={2} />
            <span className="hidden xl:inline">{label}</span>
            {badge && (
              <CountBadge
                count={counts[badge]}
                className="absolute right-1 top-1 xl:static xl:ml-auto"
              />
            )}
          </NavLink>
        ))}
      </nav>

      <button
        type="button"
        onClick={openComposer}
        aria-label="New post"
        className="btn-primary h-[46px] shrink-0 px-0 py-0 text-[15px]"
      >
        <Plus size={19} strokeWidth={2.4} />
        <span className="hidden xl:inline">New post</span>
      </button>

      <div className="mt-auto">
        <AccountMenu variant="sidebar" />
      </div>
    </header>
  );
}
