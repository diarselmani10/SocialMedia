import { useState } from "react";
import api from "../Api";
import type { Post, Comment } from "../types/Home";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { mapCachedPosts, type PostPages } from "../hooks/usePostList";
import {
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  SendHorizontal,
  Trash2,
} from "lucide-react";
import { fullDate, timeAgo } from "../utils/timeAgo";
import { Link } from "react-router-dom";

function optimizeCloudinaryUrl(url: string, width = 700, height = 394): string {
  if (!url?.includes("res.cloudinary.com")) return url;
  return url.replace(
    "/upload/",
    `/upload/w_${width},h_${height},c_fill,g_auto,f_auto,q_auto/`,
  );
}

// Every cache that holds a list of posts. Prefix matching means
// ["userPosts"] also covers ["userPosts", 4], ["userPosts", 7], ...
const POST_LIST_KEYS = [["posts"], ["userPosts"]];

interface PostCardProps {
  post: Post;
  /** No longer needed: all post lists are kept in sync. Kept so old callers still compile. */
  queryKey?: unknown;
  currentUserId?: string | number;
}

export default function PostCard({ post, currentUserId }: PostCardProps) {
  const queryClient = useQueryClient();
  const [isExpanded, setIsExpanded] = useState(false);
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");
  const [openMenu, setOpenMenu] = useState(false);
  const [commentText, setCommentText] = useState("");

  const isOwner = currentUserId && post.userId === Number(currentUserId);
  const isEditing = editingPostId === post.id;
  const comments = post.comments || [];
  const visibleComments = isExpanded ? comments : comments.slice(0, 2);
  const profileHref = isOwner ? "/myprofile" : `/user/${post.userId}`;

  // Apply a change to this post in every cached post list.
  const updateAllLists = (updater: (posts: Post[]) => Post[]) => {
    POST_LIST_KEYS.forEach((key) =>
      queryClient.setQueriesData<PostPages | Post[]>({ queryKey: key }, (old) =>
        mapCachedPosts(old, updater),
      ),
    );
  };

  const mapPost = (fn: (p: Post) => Post) => (posts: Post[]) =>
    posts.map((p) => (p.id === post.id ? fn(p) : p));

  // Refetch from the server so counts/flags can't stay stale.
  const refreshAllLists = () =>
    POST_LIST_KEYS.forEach((key) =>
      queryClient.invalidateQueries({ queryKey: key }),
    );

  const toggleLikeMutation = useMutation({
    mutationFn: () =>
      post.isLikedByCurrentUser
        ? api.delete(`/like/${post.id}`)
        : api.post(`/like/${post.id}`),
    onMutate: async () => {
      await Promise.all(
        POST_LIST_KEYS.map((key) =>
          queryClient.cancelQueries({ queryKey: key }),
        ),
      );
      const snapshots = POST_LIST_KEYS.flatMap((key) =>
        queryClient.getQueriesData<PostPages | Post[]>({ queryKey: key }),
      );
      updateAllLists(
        mapPost((p) => ({
          ...p,
          likesCount: p.isLikedByCurrentUser
            ? p.likesCount - 1
            : p.likesCount + 1,
          isLikedByCurrentUser: !p.isLikedByCurrentUser,
        })),
      );
      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      context?.snapshots.forEach(([key, data]) =>
        queryClient.setQueryData(key, data),
      );
    },
    onSettled: refreshAllLists,
  });

  const deletePostMutation = useMutation({
    mutationFn: () => api.delete(`/post/${post.id}`),
    onSuccess: () => {
      updateAllLists((posts) => posts.filter((p) => p.id !== post.id));
    },
    onSettled: refreshAllLists,
  });

  const editPostMutation = useMutation({
    mutationFn: (content: string) => api.patch(`/post/${post.id}`, { content }),
    onSuccess: (response) => {
      updateAllLists(
        mapPost((p) => ({ ...p, content: response.data.content })),
      );
      setEditingPostId(null);
      setEditContent("");
    },
    onSettled: refreshAllLists,
  });

  const addCommentMutation = useMutation({
    mutationFn: (text: string) =>
      api.post(`/comment/${post.id}`, { content: text }),
    onSuccess: (response) => {
      const newComment: Comment = response.data;
      updateAllLists(
        mapPost((p) => ({
          ...p,
          comments: [...(p.comments || []), newComment],
        })),
      );
    },
    onSettled: refreshAllLists,
  });

  const handleAddComment = () => {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    if (trimmed.length > 200) {
      alert("Comment must be less than 200 characters.");
      return;
    }
    addCommentMutation.mutate(trimmed);
    setCommentText("");
  };

  return (
    <article className="card mb-4 p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-3">
        <img
          src={
            post.profilePic
              ? optimizeCloudinaryUrl(post.profilePic, 80)
              : "/default-avatar.png"
          }
          width={40}
          height={40}
          alt={`${post.username}'s avatar`}
          className="avatar h-10 w-10"
        />
        <div className="min-w-0 flex-1 leading-tight">
          <Link
            to={profileHref}
            className="block truncate text-[15px] font-bold text-ink-deep hover:underline"
          >
            {post.username}
          </Link>
          <time
            dateTime={post.createdAt}
            title={fullDate(post.createdAt)}
            className="text-xs text-stone"
          >
            {timeAgo(post.createdAt)}
          </time>
        </div>
        {isOwner && (
          <div className="relative">
            <button
              onClick={() => setOpenMenu(!openMenu)}
              aria-label="Post options"
              aria-expanded={openMenu}
              className="icon-btn"
            >
              <MoreHorizontal size={20} />
            </button>
            {openMenu && (
              <div className="absolute right-0 z-10 mt-1 w-40 overflow-hidden rounded-2xl border border-hairline-soft bg-surface p-1.5 shadow-float">
                <button
                  onClick={() => {
                    setEditingPostId(post.id);
                    setEditContent(post.content);
                    setOpenMenu(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-ink transition hover:bg-surface-soft"
                >
                  <Pencil size={16} /> Edit
                </button>
                <button
                  onClick={() => {
                    deletePostMutation.mutate();
                    setOpenMenu(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-critical transition hover:bg-critical-soft"
                >
                  <Trash2 size={16} /> Delete
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="mb-3">
          <textarea
            className="input mb-3 h-auto py-3"
            rows={3}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              onClick={() => editPostMutation.mutate(editContent)}
              disabled={editPostMutation.isPending}
              className="btn-primary btn-compact"
            >
              {editPostMutation.isPending ? "Saving..." : "Save"}
            </button>
            <button
              onClick={() => setEditingPostId(null)}
              className="btn-ghost btn-compact"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          {post.content && (
            <p className="mb-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-ink">
              {post.content}
            </p>
          )}
          {post.imageUrl && (
            <div
              className="relative mb-3 w-full overflow-hidden rounded-2xl bg-surface-soft"
              style={{ aspectRatio: "16/9" }}
            >
              <img
                src={optimizeCloudinaryUrl(post.imageUrl, 700, 394)}
                fetchPriority="high"
                alt={`Post by ${post.username}`}
                onError={(e) => {
                  // Hide broken images instead of showing an empty box.
                  e.currentTarget.parentElement?.classList.add("hidden");
                }}
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </>
      )}

      <div className="-ml-2 flex items-center gap-1">
        <button
          onClick={() => toggleLikeMutation.mutate()}
          aria-pressed={post.isLikedByCurrentUser}
          aria-label={post.isLikedByCurrentUser ? "Unlike" : "Like"}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition ${
            post.isLikedByCurrentUser
              ? "bg-accent-soft text-accent"
              : "text-steel hover:bg-accent-soft hover:text-accent"
          }`}
        >
          <Heart
            size={18}
            className={`transition-transform active:scale-125 ${
              post.isLikedByCurrentUser ? "fill-current" : ""
            }`}
          />
          {post.likesCount}
        </button>
        <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-steel">
          <MessageCircle size={18} />
          {comments.length}
        </span>
      </div>

      <div className="relative mt-3">
        <input
          value={commentText}
          placeholder="Write a comment…"
          aria-label="Write a comment"
          maxLength={200}
          className="search-pill pr-12"
          onChange={(e) => setCommentText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAddComment();
          }}
        />
        {commentText.trim() && (
          <button
            onClick={handleAddComment}
            aria-label="Post comment"
            className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-primary transition hover:bg-primary-soft"
          >
            <SendHorizontal size={17} />
          </button>
        )}
      </div>

      {comments.length > 0 && (
        <div className="mt-3 space-y-2">
          {visibleComments.map((comment) => (
            <div key={comment.id} className="flex items-start gap-2.5">
              <img
                src={comment.profilePic || "/default-avatar.png"}
                alt=""
                className="avatar mt-0.5 h-8 w-8"
              />
              <div className="min-w-0 rounded-2xl rounded-tl-md bg-surface-soft px-3.5 py-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-[13px] font-bold text-ink-deep">
                    {comment.username}
                  </span>
                  <time
                    dateTime={comment.createdAt}
                    title={fullDate(comment.createdAt)}
                    className="text-[11px] text-stone"
                  >
                    {timeAgo(comment.createdAt)}
                  </time>
                </div>
                <p className="break-words text-sm text-charcoal">
                  {comment.content}
                </p>
              </div>
            </div>
          ))}
          {comments.length > 2 && (
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="ml-10 text-sm font-semibold text-primary-deep underline-offset-2 hover:underline"
            >
              {isExpanded
                ? "Show less"
                : `See ${comments.length - 2} more comments`}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
