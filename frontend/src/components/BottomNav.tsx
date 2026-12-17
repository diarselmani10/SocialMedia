import { NavLink, useLocation } from "react-router-dom";
import { PenSquare } from "lucide-react";
import { NAV_ITEMS } from "./navItems";
import { CountBadge } from "./TopBar";
import { useNavCounts } from "../hooks/useNavCounts";
import { useOpenComposer } from "../context/ComposerContext";

/** Phone navigation: tab bar at the bottom plus a floating "new post" button. */
export default function BottomNav() {
  const counts = useNavCounts();
  const openComposer = useOpenComposer();
  const { pathname } = useLocation();
  const showFab = !pathname.startsWith("/messages");

  return (
    <>
      {showFab && (
        <button
          type="button"
          onClick={openComposer}
          aria-label="New post"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-lg bg-primary text-white shadow-float transition active:scale-95 md:hidden"
        >
          <PenSquare size={22} />
        </button>
      )}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-bar-line bg-bar pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5">
          {NAV_ITEMS.map(({ label, path, icon: Icon, badge }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              aria-label={label}
              className={({ isActive }) =>
                `flex items-center justify-center transition-colors ${isActive ? "text-white" : "text-bar-text"}`
              }
            >
              {({ isActive }) => (
                <span className="relative">
                  <Icon size={24} strokeWidth={isActive ? 2.4 : 1.9} />
                  {badge && (
                    <CountBadge
                      count={counts.total}
                      className="absolute -right-2.5 -top-1.5"
                    />
                  )}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
}
