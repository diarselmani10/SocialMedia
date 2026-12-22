import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import type { Post } from "../types/Home";
import { isTextTile } from "../utils/textTile";
import { optimizeCloudinaryUrl } from "../utils/cloudinary";
import { timeAgo } from "../utils/timeAgo";
import Avatar from "./Avatar";
import TextTile from "./TextTile";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useOpenComposer } from "../context/ComposerContext";

const WINDOW_MS = 48 * 60 * 60 * 1000;
const SLIDE_MS = 5000;
const SEEN_KEY = "seenMoments";

interface Moment {
  userId: number;
  username: string;
  profilePic: string | null;
  posts: Post[]; // oldest first, like a story
}

function readSeen(): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}
function saveSeen(seen: Set<number>) {
  try {
    // Keep the list short; old ids fall out of the 48h window anyway.
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-300)));
  } catch {
    // storage blocked: rings just stay "new" for this visit
  }
}

/** Groups recent photo/tile posts by person; your own first, then most recent. */
function buildMoments(posts: Post[], myId: number): Moment[] {
  const now = Date.now();
  const byUser = new Map<number, Moment>();
  for (const p of posts) {
    if (now - new Date(p.createdAt).getTime() > WINDOW_MS) continue;
    if (!p.imageUrl && !isTextTile(p)) continue;
    const m = byUser.get(p.userId) ?? {
      userId: p.userId,
      username: p.username,
      profilePic: p.profilePic,
      posts: [],
    };
    m.posts.unshift(p); // feed is newest-first; stories play oldest-first
    byUser.set(p.userId, m);
  }
  return [...byUser.values()].sort((a, b) => {
    if (a.userId === myId) return -1;
    if (b.userId === myId) return 1;
    const last = (m: Moment) =>
      new Date(m.posts[m.posts.length - 1].createdAt).getTime();
    return last(b) - last(a);
  });
}

function MomentViewer({
  moments,
  startIndex,
  onSeen,
  onClose,
}: {
  moments: Moment[];
  startIndex: number;
  onSeen: (postId: number) => void;
  onClose: () => void;
}) {
  const [person, setPerson] = useState(startIndex);
  const [slide, setSlide] = useState(0);
  const moment = moments[person];
  const post = moment.posts[slide];

  // Move to a slide and mark it seen in the same step (no effect watching post.id).
  const go = useCallback(
    (p: number, s: number) => {
      setPerson(p);
      setSlide(s);
      onSeen(moments[p].posts[s].id);
    },
    [moments, onSeen],
  );

  const next = useCallback(() => {
    if (slide < moment.posts.length - 1) go(person, slide + 1);
    else if (person < moments.length - 1) go(person + 1, 0);
    else onClose();
  }, [slide, person, moment.posts.length, moments.length, onClose, go]);

  const prev = useCallback(() => {
    if (slide > 0) go(person, slide - 1);
    else if (person > 0) go(person - 1, moments[person - 1].posts.length - 1);
  }, [slide, person, moments, go]);

  useEffect(() => {
    const timer = window.setTimeout(next, SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [next, prev, onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Moments from ${moment.username}`}
      className="animate-fade-in fixed inset-0 z-[150] flex items-center justify-center bg-[#08080b]"
    >
      <button
        onClick={onClose}
        aria-label="Close moments"
        className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
      >
        <X size={26} />
      </button>

      <div className="relative flex h-full w-full max-w-[440px] flex-col justify-center sm:h-[min(92dvh,780px)]">
        {/* Progress, one bar per post from this person */}
        <div className="absolute inset-x-3 top-3 z-10 flex gap-1">
          {moment.posts.map((p, i) => (
            <div
              key={p.id}
              className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30"
            >
              <div
                key={`${p.id}-${i === slide}`}
                className={`h-full origin-left rounded-full bg-white ${
                  i < slide
                    ? ""
                    : i === slide
                      ? "animate-moment-progress"
                      : "scale-x-0"
                }`}
                style={
                  i === slide
                    ? { animationDuration: `${SLIDE_MS}ms` }
                    : undefined
                }
              />
            </div>
          ))}
        </div>
        <div className="absolute inset-x-3 top-7 z-10 flex items-center gap-2.5 text-white">
          <Avatar src={moment.profilePic} name={moment.username} size={32} />
          <span className="text-[15px] font-semibold">{moment.username}</span>
          <span className="text-sm text-white/60">
            {timeAgo(post.createdAt)}
          </span>
        </div>

        <div className="flex h-full items-center overflow-hidden bg-black sm:rounded-lg">
          {post.imageUrl ? (
            <img
              src={optimizeCloudinaryUrl(post.imageUrl, 1080)}
              alt={`Photo by ${moment.username}`}
              className="max-h-full w-full object-contain"
            />
          ) : (
            <TextTile post={post} interactive={false} />
          )}
        </div>

        {post.imageUrl && post.content && (
          <p className="absolute inset-x-0 bottom-16 bg-gradient-to-t from-black/70 to-transparent px-5 pb-3 pt-10 text-[15px] text-white sm:rounded-b-2xl">
            {post.content}
          </p>
        )}
        <div className="absolute inset-x-0 bottom-4 flex justify-center">
          <Link
            to={`/post/${post.id}`}
            onClick={onClose}
            className="rounded-full bg-white/15 px-5 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/25"
          >
            Open post
          </Link>
        </div>

        {/* Tap zones: left third goes back, the rest goes forward */}
        <button
          aria-label="Previous"
          onClick={prev}
          className="absolute bottom-20 left-0 top-16 w-1/3"
        />
        <button
          aria-label="Next"
          onClick={next}
          className="absolute bottom-20 right-0 top-16 w-2/3"
        />
      </div>

      <button
        onClick={prev}
        aria-label="Previous"
        className="absolute left-[calc(50%-290px)] hidden h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:flex"
      >
        <ChevronLeft size={24} />
      </button>
      <button
        onClick={next}
        aria-label="Next"
        className="absolute right-[calc(50%-290px)] hidden h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:flex"
      >
        <ChevronRight size={24} />
      </button>
    </div>,
    document.body,
  );
}

/** Ring row at the top of the feed. Blue ring = something you have not seen yet. */
export default function Moments({
  posts,
  myId,
}: {
  posts: Post[];
  myId: number;
}) {
  const moments = useMemo(() => buildMoments(posts, myId), [posts, myId]);
  const [seen, setSeen] = useState<Set<number>>(readSeen);
  const [open, setOpen] = useState<number | null>(null);

  const markSeen = useCallback((postId: number) => {
    setSeen((old) => {
      if (old.has(postId)) return old;
      const next = new Set(old).add(postId);
      saveSeen(next);
      return next;
    });
  }, []);
  const close = useCallback(() => setOpen(null), []);

  const { username, profile } = useCurrentUser();
  const openComposer = useOpenComposer();
  const hasOwn = moments.some((m) => m.userId === myId);

  return (
    <section aria-label="Moments">
      <ul className="flex gap-4 overflow-x-auto px-4 [scrollbar-width:none] sm:px-0">
        {!hasOwn && (
          <li>
            <button
              onClick={openComposer}
              className="flex w-[72px] flex-col items-center gap-1.5"
            >
              <span className="relative rounded-full bg-hairline p-0.5">
                <span className="block rounded-full bg-surface p-[3px]">
                  <Avatar src={profile?.profilePic} name={username} size={60} />
                </span>
                <span className="absolute bottom-0 right-0 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#2563eb] text-white ring-2 ring-surface">
                  <Plus size={14} strokeWidth={2.6} />
                </span>
              </span>
              <span className="text-[13px] text-steel">Add yours</span>
            </button>
          </li>
        )}
        {moments.map((m, i) => {
          const unseen = m.posts.some((p) => !seen.has(p.id));
          const isMe = m.userId === myId;
          return (
            <li key={m.userId}>
              <button
                onClick={() => {
                  markSeen(m.posts[0].id);
                  setOpen(i);
                }}
                className="flex w-[72px] flex-col items-center gap-1.5"
                aria-label={`${isMe ? "Your" : `${m.username}'s`} moments${unseen ? ", new" : ""}`}
              >
                <span
                  className={`rounded-full p-0.5 ${
                    unseen ? "bg-primary" : "bg-hairline"
                  }`}
                >
                  <span className="block rounded-full bg-surface p-[3px]">
                    <Avatar src={m.profilePic} name={m.username} size={60} />
                  </span>
                </span>
                <span
                  className={`w-full truncate text-center text-[13px] ${unseen ? "font-semibold text-ink-deep" : "text-steel"}`}
                >
                  {isMe ? "You" : m.username}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {open !== null && (
        <MomentViewer
          moments={moments}
          startIndex={open}
          onSeen={markSeen}
          onClose={close}
        />
      )}
    </section>
  );
}
