import { useId } from "react";
import { Link } from "react-router-dom";

/** Brand mark: a speech bubble with a heart, on a blue tile. */
export function LogoMark({ size = 32 }: { size?: number }) {
  // Unique per instance: a hidden copy (display:none) would otherwise own the gradient.
  const gradientId = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="32">
          <stop offset="0" stopColor="#3b95ff" />
          <stop offset="1" stopColor="#1466d6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />
      <path
        d="M13 7.5h6a6.5 6.5 0 0 1 6.5 6.5v.5a6.5 6.5 0 0 1-6.5 6.5h-5l-4.2 3.6V20.4A6.5 6.5 0 0 1 6.5 14.5V14A6.5 6.5 0 0 1 13 7.5Z"
        fill="#fff"
      />
      <path
        d="M16 18.4l-3.3-3.2a2 2 0 0 1 2.9-2.8l.4.4.4-.4a2 2 0 0 1 2.9 2.8Z"
        fill="#1d7cf2"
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
