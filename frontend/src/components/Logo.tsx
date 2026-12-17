import { Link } from "react-router-dom";

/** Brand mark: two overlapping squares, blue over light blue. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <rect x="0" y="0" width="20" height="20" rx="3" fill="#2563eb" />
      <rect
        x="10"
        y="10"
        width="20"
        height="20"
        rx="3"
        fill="#93c5fd"
        fillOpacity="0.9"
      />
    </svg>
  );
}

/** Lowercase wordmark next to the mark. `light` = white text (navy bar). */
export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span
      className={`text-lg font-bold tracking-[-0.02em] ${light ? "text-white" : "text-ink-deep"}`}
    >
      socialmedia
    </span>
  );
}

export default function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/" onClick={onClick} className="flex items-center gap-2.5">
      <LogoMark />
      <Wordmark />
    </Link>
  );
}
