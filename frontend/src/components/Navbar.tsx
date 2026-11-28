import { NavLink, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Home,
  LogOut,
  MessageCircle,
  UserCircle2,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import api from "../Api";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

async function fetchUnreadCount(): Promise<number> {
  const response = await api.get("/notifications/unread-count");
  return response.data.count;
}

interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Home", path: "/", icon: Home },
  { label: "Requests", path: "/followrequests", icon: UserPlus },
  { label: "Discover", path: "/addfriends", icon: Users },
  { label: "Messages", path: "/messages", icon: MessageCircle },
  { label: "Profile", path: "/myprofile", icon: UserCircle2 },
];

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface">
      {count > 9 ? "9+" : count}
    </span>
  );
}

const Navbar = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const { data: unreadCount = 0 } = useQuery<number>({
    queryKey: ["unreadNotifications"],
    queryFn: fetchUnreadCount,
    refetchInterval: 30000,
    enabled: !!user,
  });

  const desktopLink = ({ isActive }: { isActive: boolean }) =>
    `relative flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
      isActive
        ? "bg-primary-soft text-primary-deep"
        : "text-charcoal hover:bg-surface-soft hover:text-ink-deep"
    }`;

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-hairline-soft/80 bg-surface/75 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Logo />

          {user ? (
            <>
              <nav
                aria-label="Main"
                className="hidden items-center gap-1 md:flex"
              >
                {NAV_ITEMS.map(({ label, path, icon: Icon }) => (
                  <NavLink key={path} to={path} end className={desktopLink}>
                    <Icon size={18} strokeWidth={2.2} />
                    <span className="hidden lg:inline">{label}</span>
                  </NavLink>
                ))}
              </nav>

              <div className="flex items-center gap-1">
                <NavLink
                  to="/notifications"
                  aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ""}`}
                  className={({ isActive }) =>
                    `icon-btn relative ${isActive ? "bg-primary-soft text-primary-deep" : ""}`
                  }
                >
                  <Bell size={19} strokeWidth={2.2} />
                  <Badge count={unreadCount} />
                </NavLink>
                <ThemeToggle />
                <button
                  onClick={handleLogout}
                  className="icon-btn"
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut size={19} strokeWidth={2.2} />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button
                onClick={() => navigate("/login")}
                className="btn-primary"
              >
                Log in
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      {user && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-50 border-t border-hairline-soft/80 bg-surface/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-5">
            {NAV_ITEMS.map(({ label, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors ${
                    isActive ? "text-primary-deep" : "text-steel"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
                        isActive ? "bg-primary-soft" : ""
                      }`}
                    >
                      <Icon size={21} strokeWidth={isActive ? 2.4 : 2} />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </>
  );
};

export default Navbar;
