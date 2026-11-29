import { NavLink } from "react-router-dom";
import { PenSquare } from "lucide-react";
import { LogoMark } from "./Logo";
import AccountMenu from "./AccountMenu";
import { NAV_ITEMS } from "./navItems";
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
      className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface ${className}`}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

/** Left navigation: icon rail on tablets, full sidebar on wide screens. Hidden on phones. */
export default function Sidebar() {
  const counts = useNavCounts();
  const openComposer = useOpenComposer();

  return (
    <aside className="sticky top-0 hidden h-dvh shrink-0 flex-col justify-between px-3 py-3 md:flex md:w-[88px] xl:w-[264px]">
      <div className="flex flex-col items-center xl:items-stretch">
        <NavLink
          to="/"
          aria-label="SocialMedia home"
          className="mb-3 flex items-center gap-3 rounded-full p-2.5 font-display text-[23px] font-extrabold tracking-[-0.03em] text-ink-deep transition hover:bg-surface-soft"
        >
          <LogoMark size={36} />
          <span className="hidden xl:inline">SocialMedia</span>
        </NavLink>

        <nav
          aria-label="Main"
          className="flex flex-col items-center gap-1 xl:items-stretch"
        >
          {NAV_ITEMS.map(({ label, path, icon: Icon, badge }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              title={label}
              className={({ isActive }) =>
                `relative flex items-center gap-4 rounded-full p-3 text-[17px] transition-colors xl:pr-6 ${
                  isActive
                    ? "font-bold text-ink-deep"
                    : "font-medium text-charcoal hover:bg-surface-soft hover:text-ink-deep"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <Icon
                      size={26}
                      strokeWidth={isActive ? 2.5 : 1.9}
                      className={isActive ? "text-primary" : ""}
                    />
                    {badge && (
                      <CountBadge
                        count={counts.total}
                        className="absolute -right-2 -top-1.5"
                      />
                    )}
                  </span>
                  <span className="hidden xl:inline">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={openComposer}
          aria-label="New post"
          className="btn-primary mt-4 h-12 w-12 p-0 text-base xl:w-full xl:px-6"
        >
          <PenSquare size={20} className="xl:hidden" />
          <span className="hidden xl:inline">Post</span>
        </button>
      </div>

      <AccountMenu variant="sidebar" />
    </aside>
  );
}
