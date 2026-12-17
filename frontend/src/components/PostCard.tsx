import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Heart,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Send,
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
import { fullDate, postTimestamp, timeAgo } from "../utils/timeAgo";
import { optimizeCloudinaryUrl } from "../utils/cloudinary";
import { postUrl, shareLink } from "../utils/share";
import { useToast } from "../context/ToastContext";
import Avatar from "./Avatar";
import RichText from "./RichText";
import Menu, { type MenuItem } from "./Menu";
import Lightbox from "./Lightbox";
import { apiErrorMessage } from "../utils/apiError";

interface PostCardProps {
  post: Post;
  currentUserId?: string | number;
  /** "detail" = the version at the top of a post page. */
  variant?: "feed" | "detail";
  /** Kept so older callers still compile; every cached list is updated. */
  queryKey?: unknown;
  /** Inside an already-framed column (profile, tag page): no card border. */
  bare?: boolean;
}

export default function PostCard({
  post,
  currentUserId,
  variant = "feed",
  bare = false,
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
  // Text sits above the photo, like a status update with an attachment.
  const textOnly = !post.imageUrl;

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
    onError: (err, _like, context) => {
      context?.snapshots.forEach(([key, data]) =>
        queryClient.setQueryData(key, data),
      );
      toast(apiErrorMessage(err, "Couldn't update your like"), "error");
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
    if (result === "copied") toast("Link copied");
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

  // Single click opens the photo, double click likes it with a heart burst.
  const onMediaClick = () => {
    window.clearTimeout(clickTimer.current);
    if (!post.imageUrl) return;
    clickTimer.current = window.setTimeout(() => setLightboxOpen(true), 250);
  };
  const onMediaDoubleClick = () => {
    window.clearTimeout(clickTimer.current);
    if (!post.isLikedByCurrentUser) likeMutation.mutate(true);
    setBurst((n) => n + 1);
  };

  const heartBurst = burst > 0 && (
    <Heart
      key={burst}
      size={104}
      className="animate-heart-burst pointer-events-none absolute left-1/2 top-1/2 fill-white text-white drop-shadow-lg"
    />
  );

  const editor = (
    <div className="px-4 pb-3">
      <textarea
        className="input h-auto min-h-28 resize-y py-3"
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
  );

  const photo = post.imageUrl && (
    <button
      type="button"
      onClick={onMediaClick}
      onDoubleClick={onMediaDoubleClick}
      aria-label="Open photo"
      className="relative block w-full overflow-hidden bg-surface-soft [touch-action:manipulation]"
    >
      <img
        src={optimizeCloudinaryUrl(post.imageUrl, 1080)}
        alt={`Photo by ${post.username}`}
        loading="lazy"
        className="max-h-[585px] w-full object-cover"
        onError={(e) => e.currentTarget.parentElement?.classList.add("hidden")}
      />
      {heartBurst}
    </button>
  );

  const text = post.content && (
    <div
      onDoubleClick={textOnly ? onMediaDoubleClick : undefined}
      className="relative px-4 pb-3 [touch-action:manipulation]"
    >
      <RichText
        text={post.content}
        className={`text-ink ${
          isDetail
            ? "text-[19px] leading-relaxed"
            : textOnly
              ? "text-[17px] leading-relaxed"
              : "text-[15px] leading-relaxed"
        }`}
      />
      {textOnly && heartBurst}
    </div>
  );

  const actionClass =
    "flex h-10 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold tabular-nums transition hover:bg-surface-soft";

  const actions = (
    <div className="flex items-center gap-0.5 px-2 py-1.5">
      <button
        type="button"
        onClick={toggleLike}
        aria-pressed={post.isLikedByCurrentUser}
        aria-label={`${post.isLikedByCurrentUser ? "Unlike" : "Like"}, ${post.likesCount} ${post.likesCount === 1 ? "like" : "likes"}`}
        className={`${actionClass} ${
          post.isLikedByCurrentUser ? "text-accent" : "text-charcoal"
        }`}
      >
        <Heart
          size={20}
          strokeWidth={2}
          className={
            post.isLikedByCurrentUser ? "animate-like-pop fill-current" : ""
          }
        />
        {post.likesCount > 0 && post.likesCount.toLocaleString()}
      </button>
      <Link
        to={postHref}
        aria-label={`${post.commentsCount} ${post.commentsCount === 1 ? "comment" : "comments"}`}
        className={`${actionClass} text-charcoal`}
      >
        <MessageCircle size={20} strokeWidth={2} />
        {post.commentsCount > 0 && post.commentsCount.toLocaleString()}
      </Link>
      <button
        type="button"
        onClick={share}
        aria-label="Share post"
        className={`${actionClass} text-charcoal`}
      >
        <Send size={19} strokeWidth={2} />
      </button>
    </div>
  );

  const header = (
    <div className="flex items-center gap-3 px-4 pb-2.5 pt-3.5">
      <Link to={profileHref} aria-label={`${post.username}'s profile`}>
        <Avatar src={post.profilePic} name={post.username} size={40} />
      </Link>
      <div className="min-w-0 flex-1 leading-tight">
        <Link
          to={profileHref}
          className="block truncate text-[15px] font-semibold text-ink-deep hover:underline"
        >
          {post.username}
        </Link>
        <Link
          to={postHref}
          className="text-[13px] text-steel hover:underline"
          title={fullDate(post.createdAt)}
        >
          <time dateTime={post.createdAt}>
            {isDetail ? postTimestamp(post.createdAt) : timeAgo(post.createdAt)}
          </time>
        </Link>
      </div>
      <Menu
        label="Post options"
        trigger={<MoreHorizontal size={20} />}
        items={menuItems}
      />
    </div>
  );

  const lightbox = lightboxOpen && post.imageUrl && (
    <Lightbox
      src={post.imageUrl}
      alt={`Photo by ${post.username}`}
      onClose={() => setLightboxOpen(false)}
    />
  );

  const frame =
    isDetail || bare
      ? "border-b border-hairline-soft bg-surface"
      : "overflow-hidden border-b border-hairline-soft bg-surface sm:mb-4 sm:rounded-lg sm:border sm:border-hairline";

  return (
    <article className={frame}>
      {header}
      {isEditing ? (
        editor
      ) : (
        <>
          {text}
          {photo}
        </>
      )}
      {actions}
      {lightbox}
    </article>
  );
}
