import { useCallback, useRef, useState } from "react";
import { useDismiss } from "../hooks/useDismiss";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Hash, Search } from "lucide-react";
import api from "../Api";
import Avatar from "./Avatar";
import type { SearchUser } from "../types/UserProfile";

const TAG = /^#?([\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*)$/u;

/** Search people by name; "#something" offers the hashtag page. */
export default function SearchBox({
  autoFocus = false,
  variant = "page",
}: {
  autoFocus?: boolean;
  /** "bar" = dark field for the navy top bar. */
  variant?: "page" | "bar";
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const timer = useRef<number | undefined>(undefined);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  // Search 250 ms after the last keystroke, not on every key.
  const onType = (value: string) => {
    setQuery(value);
    setOpen(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDebounced(value.trim()), 250);
  };

  const userQuery = debounced.replace(/^[@#]/, "");
  const { data: users = [] } = useQuery<SearchUser[]>({
    queryKey: ["searchedUsers", userQuery],
    queryFn: async () =>
      (await api.get("/user/search", { params: { query: userQuery } })).data,
    enabled: userQuery.length > 0 && !debounced.startsWith("#"),
  });

  const tag = query.trim().match(TAG)?.[1];
  const showResults = open && query.trim().length > 0;

  const goToTag = () => {
    if (!tag) return;
    setOpen(false);
    navigate(`/tag/${encodeURIComponent(tag)}`);
  };

  return (
    <div ref={ref} className="relative">
      <Search
        size={18}
        className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${variant === "bar" ? "text-bar-text" : "text-stone"}`}
      />
      <input
        type="search"
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => onType(e.target.value)}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && query.trim().startsWith("#")) goToTag();
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Search people or #tags"
        aria-label="Search people or hashtags"
        className={
          variant === "bar"
            ? "h-9 w-full rounded-md border border-bar-line bg-bar-soft pl-10 pr-3 text-sm text-white outline-none transition placeholder:text-bar-text focus:border-primary focus:ring-2 focus:ring-primary/30"
            : "search-pill h-11 pl-10"
        }
      />
      {showResults && (
        <div className="animate-pop-in absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-lg border border-hairline-soft bg-surface p-1.5 shadow-float">
          {tag && (
            <button
              onClick={goToTag}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition hover:bg-surface-soft"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary-deep">
                <Hash size={18} />
              </span>
              <span className="text-[15px] font-semibold text-ink-deep">
                Posts with #{tag}
              </span>
            </button>
          )}
          {users.map((u) => (
            <Link
              key={u.id}
              to={`/user/${u.id}`}
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-md px-3 py-2 transition hover:bg-surface-soft"
            >
              <Avatar src={u.profilePic} name={u.username} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-bold text-ink-deep">
                  {u.username}
                </span>
                <span className="block truncate text-[13px] text-stone">
                  {u.bio || `@${u.username}`}
                </span>
              </span>
            </Link>
          ))}
          {!tag && users.length === 0 && debounced === query.trim() && (
            <p className="px-3 py-3 text-sm text-steel">
              No people match “{query.trim()}”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
