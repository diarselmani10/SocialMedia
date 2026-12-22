import { Link } from "react-router-dom";

/**
 * Brand mark: two hooks that link into an S. The top one takes the text colour
 * (white on black, black on white), the bottom one is always cobalt.
 */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="4 4 40 40"
      fill="none"
      strokeWidth="8.5"
      className="shrink-0"
      aria-hidden="true"
    >
      <path d="M39 9.5H18.5a8.2 8.2 0 0 0 0 16.4H22" stroke="currentColor" />
      <path d="M9 38.5h20.5a8.2 8.2 0 0 0 0-16.4H26" stroke="#0047ff" />
    </svg>
  );
}

/** Lowercase wordmark next to the mark. `light` = white text (black bar). */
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
