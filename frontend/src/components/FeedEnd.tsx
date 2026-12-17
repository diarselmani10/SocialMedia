import { useCallback } from "react";
import { Loader2 } from "lucide-react";

/**
 * Infinite scroll: loads the next page when this element scrolls into view.
 * Falls back to a button if IntersectionObserver isn't available.
 */
export default function FeedEnd({
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  isEmpty,
}: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  isEmpty: boolean;
}) {
  // Watch the sentinel through a ref callback (React 19 runs its cleanup), so no
  // effect is needed. It re-attaches when the paging state changes.
  const sentinel = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el || !hasNextPage || !("IntersectionObserver" in window)) return;
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting && !isFetchingNextPage) fetchNextPage();
        },
        { rootMargin: "600px 0px" },
      );
      observer.observe(el);
      return () => observer.disconnect();
    },
    [hasNextPage, isFetchingNextPage, fetchNextPage],
  );

  if (isEmpty) return null;

  return (
    <div
      ref={sentinel}
      className="flex justify-center px-4 py-8 text-sm text-stone"
    >
      {isFetchingNextPage ? (
        <Loader2
          size={22}
          className="animate-spin text-primary"
          aria-label="Loading more"
        />
      ) : hasNextPage ? (
        <button onClick={fetchNextPage} className="btn-ghost btn-compact">
          Load more
        </button>
      ) : (
        <span>You're all caught up ✨</span>
      )}
    </div>
  );
}
