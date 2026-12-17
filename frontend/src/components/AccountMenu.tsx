import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, LogOut, Monitor, Moon, Sun, UserRound } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useTheme, type ThemePreference } from "../hooks/useTheme";
import Avatar from "./Avatar";

const THEMES: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/**
 * The signed-in user's chip (sidebar bottom / mobile header) with a popover
 * for theme and logging out.
 */
export default function AccountMenu({
  variant,
}: {
  variant: "sidebar" | "header" | "bar";
}) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { username, profile } = useCurrentUser();
  const { preference, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) =>
      !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate("/login");
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className={
          variant === "sidebar"
            ? "flex w-full items-center gap-3 rounded-md p-2 text-left transition hover:bg-surface-soft xl:pr-4"
            : "flex rounded-avatar ring-offset-2 ring-offset-bar focus-visible:ring-2 focus-visible:ring-primary"
        }
      >
        <Avatar
          src={profile?.profilePic}
          name={username}
          size={variant === "sidebar" ? 42 : 34}
        />
        {variant === "sidebar" && (
          <span className="hidden min-w-0 flex-1 xl:block">
            <span className="block truncate text-[15px] font-bold text-ink-deep">
              {username}
            </span>
            <span className="block truncate text-sm text-stone">
              @{username}
            </span>
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className={`animate-pop-in absolute z-50 w-64 rounded-lg border border-hairline-soft bg-surface p-2 shadow-float ${
            variant === "sidebar"
              ? "bottom-full left-0 mb-2"
              : variant === "bar"
                ? "right-0 top-full mt-2"
                : "left-0 top-full mt-2"
          }`}
        >
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              navigate("/myprofile");
            }}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-[15px] font-semibold text-ink transition hover:bg-surface-soft"
          >
            <UserRound size={18} /> View profile
          </button>
          <p className="px-3 pb-1 pt-3 text-xs font-bold uppercase tracking-wider text-stone">
            Theme
          </p>
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              role="menuitemradio"
              aria-checked={preference === value}
              onClick={() => setTheme(value)}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-[15px] font-semibold text-ink transition hover:bg-surface-soft"
            >
              <Icon size={18} />
              <span className="flex-1 text-left">{label}</span>
              {preference === value && (
                <Check size={17} className="text-primary" />
              )}
            </button>
          ))}
          <div className="my-1.5 h-px bg-hairline-soft" />
          <button
            role="menuitem"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-[15px] font-semibold text-critical transition hover:bg-critical-soft"
          >
            <LogOut size={18} /> Log out @{username}
          </button>
        </div>
      )}
    </div>
  );
}
