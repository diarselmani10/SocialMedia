/** Compact relative time: "now", "5m", "3h", "2d", or a date for older items. */
export function timeAgo(iso: string): string {
  const date = new Date(iso);
  const seconds = Math.max(0, (Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

/** Full timestamp for tooltips. */
export function fullDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

/** "3:45 PM, Nov 28, 2026" — used under a single post. */
export function postTimestamp(iso: string): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const day = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${time}, ${day}`;
}

/** "November 2026" — for "Joined …" on profiles. */
export function monthYear(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

/** 1234 → "1.2K" */
export function compactNumber(n: number): string {
  return new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
}

/** "3:45 PM" — under chat messages. */
export function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Lines shown under the picture on the timeline: "9:12 AM" today,
 * "10:05 PM / Thu" this past week, "Dec 3" before that.
 */
export function timelineStamp(iso: string): string[] {
  const date = new Date(iso);
  if (dayLabel(iso) === "Today") return [clockTime(iso)];
  if (Date.now() - date.getTime() < 6 * 86_400_000)
    return [
      clockTime(iso),
      date.toLocaleDateString(undefined, { weekday: "short" }),
    ];
  const day = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return date.getFullYear() === new Date().getFullYear()
    ? [day]
    : [day, String(date.getFullYear())];
}

/** Local calendar day, for grouping chat messages: "2026-12-18". */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** "Today", "Yesterday", "Monday" (this week), "Dec 3" or "Dec 3, 2025". */
export function dayLabel(iso: string): string {
  const date = new Date(iso);
  const startOf = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(new Date()) - startOf(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7)
    return date.toLocaleDateString(undefined, { weekday: "long" });
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}
