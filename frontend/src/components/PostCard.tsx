import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Heart,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Share,
  Trash2,
  UserRound,
} from "lucide-react";
import api from "../Api";
import type { Post } from "../types/Home";
import {
  mapCachedPosts,
  POST_QUERY_KEYS,
  type CachedPosts,
} from "../hooks/usePostList";
import {
  compactNumber,
  fullDate,
  postTimestamp,
  timeAgo,
} from "../utils/timeAgo";
import { optimizeCloudinaryUrl } from "../utils/cloudinary";
import { postUrl, shareLink } from "../utils/share";
import { useToast } from "../context/ToastContext";
import Avatar from "./Avatar";
import RichText from "./RichText";
import Menu, { type MenuItem } from "./Menu";
import Lightbox from "./Lightbox";

interface PostCardProps {
  post: Post;
  currentUserId?: string | number;
  /** "detail" = the big version at the top of a post page. */
  variant?: "feed" | "detail";
  /** Kept so older callers still compile; every cached list is updated. */
  queryKey?: unknown;
}

export default function PostCard({
  post,
  currentUserId,
  variant = "feed",
}: PostCardProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [burst, setBurst] = useState(0);
  const clickTimer = useRef<number | undefined>(undefined);

  const isDetail = variant === "detail";
  const isOwner =
    currentUserId != null && post.userId === Number(currentUserId);
  const profileHref = isOwner ? "/myprofile" : `/user/${post.userId}`;
  const postHref = `/post/${post.id}`;

  // ---- cache helpers: keep every list (feeds, profiles, tags, post page) in sync ----
  const updateAll = (updater: (posts: Post[]) => Post[]) =>
    POST_QUERY_KEYS.forEach((key) =>
      queryClient.setQueriesData<CachedPosts>({ queryKey: key }, (old) =>
        mapCachedPosts(old, updater),
      ),
    );
  const mapThis = (fn: (p: Post) => Post) => (posts: Post[]) =>
    posts.map((p) => (p.id === post.id ? fn(p) : p));
  const refreshAll = () =>
    POST_QUERY_KEYS.forEach((key) =>
      queryClient.invalidateQueries({ queryKey: key }),
    );

  const likeMutation = useMutation({
    mutationFn: (like: boolean) =>
      like ? api.post(`/like/${post.id}`) : api.delete(`/like/${post.id}`),
    onMutate: async (like) => {
      await Promise.all(
        POST_QUERY_KEYS.map((key) =>
          queryClient.cancelQueries({ queryKey: key }),
        ),
      );
      const snapshots = POST_QUERY_KEYS.flatMap((key) =>
        queryClient.getQueriesData<CachedPosts>({ queryKey: key }),
      );
      updateAll(
        mapThis((p) => ({
          ...p,
          isLikedByCurrentUser: like,
          likesCount: Math.max(0, p.likesCount + (like ? 1 : -1)),
        })),
      );
      return { snapshots };
    },
    onError: (_err, _like, context) => {
      context?.snapshots.forEach(([key, data]) =>
        queryClient.setQueryData(key, data),
      );
      toast("Couldn't update your like", "error");
    },
  });

  const toggleLike = () => likeMutation.mutate(!post.isLikedByCurrentUser);

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/post/${post.id}`),
    onSuccess: () => {
      updateAll((posts) => posts.filter((p) => p.id !== post.id));
      queryClient.invalidateQueries({ queryKey: ["user"] });
      queryClient.invalidateQueries({ queryKey: ["trendingTags"] });
      toast("Post deleted");
      if (isDetail) navigate(-1);
    },
    onError: () => toast("Couldn't delete the post", "error"),
    onSettled: () => {
      if (!isDetail) refreshAll();
    },
  });

  const editMutation = useMutation({
    mutationFn: (content: string) => api.patch(`/post/${post.id}`, { content }),
    onSuccess: (response) => {
      updateAll(mapThis((p) => ({ ...p, content: response.data.content })));
      setIsEditing(false);
      queryClient.invalidateQueries({ queryKey: ["trendingTags"] });
    },
    onError: () => toast("Couldn't save your changes", "error"),
  });

  const share = async () => {
    const result = await shareLink(
      postUrl(post.id),
      `Post by ${post.username}`,
    );
    if (result === "copied") toast("Link copied to clipboard");
    if (result === "failed") toast("Couldn't copy the link", "error");
  };

  const menuItems: MenuItem[] = [
    ...(isOwner
      ? [
          {
            label: "Edit post",
            icon: <Pencil size={17} />,
            onSelect: () => {
              setEditContent(post.content);
              setIsEditing(true);
            },
          },
          {
            label: "Delete post",
            icon: <Trash2 size={17} />,
            danger: true,
            onSelect: () => {
              if (window.confirm("Delete this post? This can't be undone."))
                deleteMutation.mutate();
            },
          },
        ]
      : [
          {
            label: `View @${post.username}`,
            icon: <UserRound size={17} />,
            onSelect: () => navigate(profileHref),
          },
        ]),
    { label: "Copy link", icon: <Link2 size={17} />, onSelect: share },
  ];

  // Clicking the empty space of a feed row opens the post, like on other social sites.
  const onRowClick = (e: React.MouseEvent) => {
    if (isDetail || isEditing) return;
    const target = e.target as HTMLElement;
    if (target.closest("a, button, input, textarea, label, [data-no-nav]"))
      return;
    if (window.getSelection()?.toString()) return;
    navigate(postHref);
  };

  // Single click opens the image, double click likes it (with a heart burst).
  const onImageClick = () => {
    window.clearTimeout(clickTimer.current);
    clickTimer.current = window.setTimeout(() => setLightboxOpen(true), 250);
  };
  const onImageDoubleClick = () => {
    window.clearTimeout(clickTimer.current);
    if (!post.isLikedByCurrentUser) likeMutation.mutate(true);
    setBurst((n) => n + 1);
  };

  const header = (
    <div className="flex min-w-0 items-center gap-1.5 text-[15px] leading-5">
      <Link
        to={profileHref}
        className="truncate font-bold text-ink-deep hover:underline"
      >
        {post.username}
      </Link>
      {!isDetail && (
        <>
          <span className="text-stone" aria-hidden="true">
            ·
          </span>
          <Link
            to={postHref}
            className="shrink-0 text-stone hover:underline"
            title={fullDate(post.createdAt)}
          >
            <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
          </Link>
        </>
      )}
    </div>
  );

  const body = isEditing ? (
    <div className="mt-2" data-no-nav>
      <textarea
        className="input h-auto min-h-24 resize-y py-3"
        value={editContent}
        maxLength={2000}
        autoFocus
        onChange={(e) => setEditContent(e.target.value)}
        aria-label="Edit post"
      />
      <div className="mt-2 flex justify-end gap-2">
        <button
          onClick={() => setIsEditing(false)}
          className="btn-ghost btn-compact"
        >
          Cancel
        </button>
        <button
          onClick={() => editMutation.mutate(editContent.trim())}
          disabled={
            editMutation.isPending || (!editContent.trim() && !post.imageUrl)
          }
          className="btn-primary btn-compact"
        >
          {editMutation.isPending ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  ) : (
    <>
      {post.content && (
        <RichText
          text={post.content}
          className={`mt-0.5 text-ink ${isDetail ? "text-[19px] leading-relaxed" : "text-[15px] leading-normal"}`}
        />
      )}
      {post.imageUrl && (
        <button
          type="button"
          onClick={onImageClick}
          onDoubleClick={onImageDoubleClick}
          aria-label="Open image"
          className="relative mt-3 block w-full overflow-hidden rounded-2xl border border-hairline-soft bg-surface-soft [touch-action:manipulation]"
        >
          <img
            src={optimizeCloudinaryUrl(post.imageUrl, 1200)}
            alt={`Image posted by ${post.username}`}
            loading="lazy"
            className="max-h-[32rem] w-full object-cover"
            onError={(e) =>
              e.currentTarget.parentElement?.classList.add("hidden")
            }
          />
          {burst > 0 && (
            <Heart
              key={burst}
              size={96}
              className="animate-heart-burst pointer-events-none absolute left-1/2 top-1/2 fill-white text-white drop-shadow-lg"
            />
          )}
        </button>
      )}
    </>
  );

  const actions = (
    <div
      className={`flex items-center ${isDetail ? "justify-around border-y border-hairline-soft py-1" : "-ml-2 mt-1.5 max-w-md justify-between"}`}
    >
      <Link
        to={postHref}
        aria-label={`${post.commentsCount} comments`}
        className="group/action flex items-center gap-1 rounded-full text-[13px] font-medium text-steel transition hover:text-primary"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full transition group-hover/action:bg-primary-soft">
          <MessageCircle size={19} />
        </span>
        {post.commentsCount > 0 && compactNumber(post.commentsCount)}
      </Link>
      <button
        type="button"
        onClick={toggleLike}
        aria-pressed={post.isLikedByCurrentUser}
        aria-label={post.isLikedByCurrentUser ? "Unlike" : "Like"}
        className={`group/action flex items-center gap-1 rounded-full text-[13px] font-medium transition ${
          post.isLikedByCurrentUser
            ? "text-accent"
            : "text-steel hover:text-accent"
        }`}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full transition group-hover/action:bg-accent-soft">
          <Heart
            size={19}
            className={`transition-transform group-active/action:scale-125 ${
              post.isLikedByCurrentUser ? "animate-like-pop fill-current" : ""
            }`}
          />
        </span>
        {post.likesCount > 0 && compactNumber(post.likesCount)}
      </button>
      <button
        type="button"
        onClick={share}
        aria-label="Share post"
        className="group/action flex items-center rounded-full text-steel transition hover:text-primary"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full transition group-hover/action:bg-primary-soft">
          <Share size={18} />
        </span>
      </button>
    </div>
  );

  if (isDetail) {
    return (
      <article className="px-4 pt-4">
        <div className="flex items-center gap-3">
          <Link to={profileHref}>
            <Avatar src={post.profilePic} name={post.username} size={48} />
          </Link>
          <div className="min-w-0 flex-1">
            {header}
            <p className="text-sm text-stone">@{post.username}</p>
          </div>
          <Menu
            label="Post options"
            trigger={<MoreHorizontal size={20} />}
            items={menuItems}
          />
        </div>
        <div className="mt-3">{body}</div>
        <p className="mt-4 text-[15px] text-stone">
          <time dateTime={post.createdAt}>{postTimestamp(post.createdAt)}</time>
        </p>
        {(post.likesCount > 0 || post.commentsCount > 0) && (
          <p className="mt-3 flex gap-5 border-t border-hairline-soft pt-3 text-[15px] text-steel">
            <span>
              <strong className="text-ink-deep">{post.likesCount}</strong>{" "}
              {post.likesCount === 1 ? "like" : "likes"}
            </span>
            <span>
              <strong className="text-ink-deep">{post.commentsCount}</strong>{" "}
              {post.commentsCount === 1 ? "comment" : "comments"}
            </span>
          </p>
        )}
        <div className="mt-3">{actions}</div>
        {lightboxOpen && post.imageUrl && (
          <Lightbox
            src={post.imageUrl}
            alt={`Image posted by ${post.username}`}
            onClose={() => setLightboxOpen(false)}
          />
        )}
      </article>
    );
  }

  return (
    <article
      onClick={onRowClick}
      className="flex cursor-pointer gap-3 border-b border-hairline-soft px-4 pb-2 pt-3 transition-colors hover:bg-surface-soft/50"
    >
      <Link
        to={profileHref}
        className="shrink-0"
        aria-label={`${post.username}'s profile`}
      >
        <Avatar src={post.profilePic} name={post.username} size={44} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          {header}
          <div className="-mr-2 -mt-2">
            <Menu
              label="Post options"
              trigger={<MoreHorizontal size={18} />}
              items={menuItems}
            />
          </div>
        </div>
        {body}
        {actions}
      </div>
      {lightboxOpen && post.imageUrl && (
        <Lightbox
          src={post.imageUrl}
          alt={`Image posted by ${post.username}`}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </article>
  );
}
