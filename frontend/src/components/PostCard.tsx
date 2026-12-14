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
  // Text-only posts read like a status update; photos get a caption under them.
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
    <div className="px-3 py-3 sm:px-0">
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

  // Photo (caption shown below it) or the text itself for text-only posts.
  const media = post.imageUrl ? (
    <button
      type="button"
      onClick={onMediaClick}
      onDoubleClick={onMediaDoubleClick}
      aria-label="Open photo"
      className="relative block w-full overflow-hidden bg-surface-soft [touch-action:manipulation] sm:rounded-md"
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
  ) : textOnly && post.content ? (
    <div
      onDoubleClick={onMediaDoubleClick}
      className="relative px-3 pb-1 sm:px-0 [touch-action:manipulation]"
    >
      <RichText
        text={post.content}
        className={`text-ink ${isDetail ? "text-[19px] leading-relaxed" : "text-[16px] leading-snug"}`}
      />
      {heartBurst}
    </div>
  ) : null;

  const actions = (
    <div className="-ml-2 flex items-center gap-1">
      <button
        type="button"
        onClick={toggleLike}
        aria-pressed={post.isLikedByCurrentUser}
        aria-label={post.isLikedByCurrentUser ? "Unlike" : "Like"}
        className={`flex h-10 w-10 items-center justify-center rounded-full transition hover:opacity-70 ${
          post.isLikedByCurrentUser ? "text-accent" : "text-ink-deep"
        }`}
      >
        <Heart
          size={26}
          strokeWidth={1.9}
          className={
            post.isLikedByCurrentUser ? "animate-like-pop fill-current" : ""
          }
        />
      </button>
      <Link
        to={postHref}
        aria-label="Comment"
        className="flex h-10 w-10 items-center justify-center rounded-full text-ink-deep transition hover:opacity-70"
      >
        <MessageCircle size={25} strokeWidth={1.9} className="-scale-x-100" />
      </Link>
      <button
        type="button"
        onClick={share}
        aria-label="Share post"
        className="flex h-10 w-10 items-center justify-center rounded-full text-ink-deep transition hover:opacity-70"
      >
        <Send size={23} strokeWidth={1.9} />
      </button>
    </div>
  );

  const likesLine = (
    <p className="text-[15px] font-semibold text-ink-deep">
      {post.likesCount > 0 ? (
        `${post.likesCount.toLocaleString()} ${post.likesCount === 1 ? "like" : "likes"}`
      ) : (
        <span className="font-normal text-steel">
          Be the first to like this
        </span>
      )}
    </p>
  );

  // Caption: username then text, under a photo.
  const caption = !textOnly && post.content && (
    <p className="text-[15px] leading-snug text-ink">
      <Link to={profileHref} className="mr-1.5 font-semibold text-ink-deep">
        {post.username}
      </Link>
      <RichText text={post.content} as="span" />
    </p>
  );

  const header = (
    <div className="flex items-center gap-3 px-3 py-2.5 sm:px-0">
      <Link to={profileHref} aria-label={`${post.username}'s profile`}>
        <Avatar src={post.profilePic} name={post.username} size={36} />
      </Link>
      <div className="flex min-w-0 flex-1 items-baseline gap-2 text-[15px]">
        <Link
          to={profileHref}
          className="truncate font-semibold text-ink-deep hover:opacity-70"
        >
          {post.username}
        </Link>
        {!isDetail && (
          <Link
            to={postHref}
            className="shrink-0 text-sm text-stone hover:text-steel"
            title={fullDate(post.createdAt)}
          >
            <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
          </Link>
        )}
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

  if (isDetail) {
    return (
      <article className="border-b border-hairline-soft sm:px-4 sm:pt-1">
        {header}
        {isEditing ? editor : media}
        <div className="space-y-1.5 px-3 pb-3 pt-1 sm:px-0">
          {actions}
          <div className="flex flex-wrap items-baseline gap-x-4">
            {likesLine}
            <p className="text-[15px] text-steel">
              <strong className="font-semibold text-ink-deep">
                {post.commentsCount.toLocaleString()}
              </strong>{" "}
              {post.commentsCount === 1 ? "comment" : "comments"}
            </p>
          </div>
          {!isEditing && caption}
          <p className="pt-1 text-[13px] text-stone">
            <time dateTime={post.createdAt}>
              {postTimestamp(post.createdAt)}
            </time>
          </p>
        </div>
        {lightbox}
      </article>
    );
  }

  return (
    <article className="border-b border-hairline-soft pb-4 sm:mb-3">
      {header}
      {isEditing ? editor : media}
      <div className="space-y-1.5 px-3 pt-1 sm:px-0">
        {actions}
        {likesLine}
        {!isEditing && caption}
        <Link
          to={postHref}
          className="block text-[15px] text-stone hover:text-steel"
        >
          {post.commentsCount === 0
            ? "Add a comment…"
            : post.commentsCount === 1
              ? "View 1 comment"
              : `View all ${post.commentsCount} comments`}
        </Link>
      </div>
      {lightbox}
    </article>
  );
}
