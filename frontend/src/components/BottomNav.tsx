import { NavLink } from "react-router-dom";
import { Plus } from "lucide-react";
import { TABS_LEFT, TABS_RIGHT, type NavItem } from "./navItems";
import CountBadge from "./CountBadge";
import { useNavCounts } from "../hooks/useNavCounts";
import { useOpenComposer } from "../context/ComposerContext";

/** Phone navigation: tab bar at the bottom with "new post" in the middle. */
export default function BottomNav() {
  const counts = useNavCounts();
  const openComposer = useOpenComposer();

  const tab = ({ label, path, icon: Icon, badge }: NavItem) => (
    <NavLink
      key={path}
      to={path}
      end={path === "/"}
      aria-label={label}
      className={({ isActive }) =>
        `flex items-center justify-center transition-colors ${
          isActive
            ? "text-white shadow-[inset_0_3px_0_#3b82f6]"
            : "text-bar-text"
        }`
      }
    >
      <span className="relative">
        <Icon size={24} strokeWidth={2} />
        {badge && (
          <CountBadge
            count={counts[badge]}
            className="absolute -right-2.5 -top-1.5"
          />
        )}
      </span>
    </NavLink>
  );

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-bar-line bg-bar pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5">
        {TABS_LEFT.map(tab)}
        <button
          type="button"
          onClick={openComposer}
          aria-label="New post"
          className="flex items-center justify-center"
        >
          <span className="flex h-10 w-[46px] items-center justify-center rounded-lg bg-[#2563eb] text-white transition active:scale-95">
            <Plus size={22} strokeWidth={2.4} />
          </span>
        </button>
        {TABS_RIGHT.map(tab)}
      </div>
    </nav>
  );
}
