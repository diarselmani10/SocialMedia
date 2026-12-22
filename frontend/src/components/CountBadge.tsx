/** Small amber square with an unread count. Renders nothing at zero. */
export default function CountBadge({
  count,
  className = "",
}: {
  count: number;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={`flex h-[18px] min-w-[18px] items-center justify-center rounded bg-notice px-1 text-[11px] font-bold leading-none text-bar ${className}`}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
