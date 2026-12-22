import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import AccountMenu from "./AccountMenu";
import RightSidebar from "./RightSidebar";

export interface TabDef {
  id: string;
  label: string;
  count?: number;
}

/** Underlined tabs, as used in the sticky page header. */
export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: TabDef[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="tablist" className="flex">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative flex flex-1 items-center justify-center gap-1.5 px-4 py-3.5 text-[15px] transition-colors hover:bg-surface-soft ${
              isActive ? "font-bold text-ink-deep" : "font-medium text-steel"
            }`}
          >
            {tab.label}
            {!!tab.count && (
              <span className="rounded bg-notice px-1.5 text-[11px] font-bold text-bar">
                {tab.count}
              </span>
            )}
            {isActive && (
              <span className="absolute inset-x-3 bottom-0 h-[3px] bg-primary" />
            )}
          </button>
        );
      })}
    </div>
  );
}

interface PageProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Show a back arrow (detail pages). */
  back?: boolean;
  /** Extra buttons on the right of the header. */
  actions?: ReactNode;
  /** Rendered under the title, inside the sticky header (e.g. <Tabs/>). */
  headerBelow?: ReactNode;
  /** Hide the right column (trending, who to follow). */
  noAside?: boolean;
  /** Keep the right column but without the trending box. */
  hideTrending?: boolean;
  children: ReactNode;
}

/**
 * The standard page: a center column with a sticky, translucent header,
 * plus the right sidebar on wide screens.
 */
export default function Page({
  title,
  subtitle,
  back = false,
  actions,
  headerBelow,
  noAside = false,
  hideTrending = false,
  children,
}: PageProps) {
  const navigate = useNavigate();

  const goBack = () => {
    // Fall back to Home when the page was opened directly (no history to go back to).
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate("/");
  };

  return (
    <>
      <div className="flex min-w-0 flex-1 justify-center md:px-7">
        <div className="min-h-dvh w-full min-w-0 max-w-[660px] pb-10">
          <header className="sticky top-0 z-30 border-b border-hairline bg-surface/95 backdrop-blur-xl">
            <div className="flex min-h-14 items-center gap-3 px-4 md:min-h-0 md:px-0 md:pb-2 md:pt-6">
              {back ? (
                <button
                  type="button"
                  onClick={goBack}
                  className="icon-btn -ml-2"
                  aria-label="Back"
                >
                  <ArrowLeft size={21} />
                </button>
              ) : (
                <div className="md:hidden">
                  <AccountMenu variant="header" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-xl font-bold leading-tight md:text-[30px] md:tracking-[-0.025em]">
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-[13px] text-stone">{subtitle}</p>
                )}
              </div>
              {actions}
            </div>
            {headerBelow}
          </header>
          {children}
        </div>
      </div>
      {!noAside && <RightSidebar hideTrending={hideTrending} />}
    </>
  );
}
