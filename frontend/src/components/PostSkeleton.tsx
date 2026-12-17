/** Placeholder rows while posts load. */
export default function PostSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div aria-label="Loading posts" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="flex animate-pulse gap-3 border-b border-hairline-soft bg-surface px-4 py-4 sm:mb-4 sm:rounded-lg sm:border sm:border-hairline"
        >
          <div className="h-11 w-11 shrink-0 rounded-avatar bg-surface-soft" />
          <div className="flex-1 space-y-2.5 pt-1">
            <div className="h-3 w-40 rounded-avatar bg-surface-soft" />
            <div className="h-3 w-full rounded-avatar bg-surface-soft" />
            <div className="h-3 w-2/3 rounded-avatar bg-surface-soft" />
          </div>
        </div>
      ))}
    </div>
  );
}
