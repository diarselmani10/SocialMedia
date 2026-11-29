import { useId } from "react";
import { Link } from "react-router-dom";

/** Brand mark: two overlapping speech bubbles in a gradient tile. */
export function LogoMark({ size = 32 }: { size?: number }) {
  // Unique per instance: a hidden copy (display:none) would otherwise own the gradient.
  const gradientId = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="32" y2="32">
          <stop offset="0" stopColor="#7c5cff" />
          <stop offset="1" stopColor="#ff5a7a" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill={`url(#${gradientId})`} />
      <path
        d="M9 11.5a4.5 4.5 0 0 1 4.5-4.5h3a4.5 4.5 0 0 1 0 9H14l-3 2.5V15.3A4.5 4.5 0 0 1 9 11.5Z"
        fill="#fff"
        fillOpacity="0.95"
      />
      <path
        d="M23 18.5a4.5 4.5 0 0 0-4.5-4.5h-.6a6 6 0 0 1-3.6 3.9 4.5 4.5 0 0 0 4.2 2.6H20l3 2.5v-3.3a4.5 4.5 0 0 0 0-1.2Z"
        fill="#fff"
        fillOpacity="0.6"
      />
    </svg>
  );
}

export default function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className="flex items-center gap-2.5 font-display text-xl font-extrabold tracking-[-0.03em] text-ink-deep"
    >
      <LogoMark />
      <span>SocialMedia</span>
    </Link>
  );
}
