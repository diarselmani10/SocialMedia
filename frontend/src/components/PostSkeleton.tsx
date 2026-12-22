/** Placeholder rows while posts load. */
export default function PostSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      aria-label="Loading posts"
      aria-busy="true"
      className="px-4 pt-4 sm:px-0"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex animate-pulse gap-3 pb-10 sm:gap-[18px]">
          <div className="flex w-[52px] shrink-0 justify-center sm:w-16">
            <div className="h-9 w-9 rounded-full bg-surface-soft sm:h-11 sm:w-11" />
          </div>
          <div className="flex-1 space-y-2.5 pt-3">
            <div className="h-3 w-40 rounded bg-surface-soft" />
            <div className="h-3 w-full rounded bg-surface-soft" />
            <div className="h-3 w-2/3 rounded bg-surface-soft" />
          </div>
        </div>
      ))}
    </div>
  );
}
