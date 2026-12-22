import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MoreHorizontal, Trash2 } from "lucide-react";
import axios from "axios";
import api from "../Api";
import Page from "../components/Page";
import PostCard from "../components/PostCard";
import Avatar from "../components/Avatar";
import RichText from "../components/RichText";
import Menu from "../components/Menu";
import { useAuth } from "../context/useAuth";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useToast } from "../context/ToastContext";
import {
  mapCachedPosts,
  POST_QUERY_KEYS,
  type CachedPosts,
} from "../hooks/usePostList";
import { fullDate, timeAgo } from "../utils/timeAgo";
import type { Comment, Post } from "../types/Home";
import { apiErrorMessage } from "../utils/apiError";

export default function PostDetail() {
  const { id } = useParams<{ id: string }>();
  const postId = Number(id);
  const { user } = useAuth();
  const { username, profile } = useCurrentUser();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [reply, setReply] = useState("");

  const {
    data: post,
    isLoading,
    error,
  } = useQuery<Post>({
    queryKey: ["post", postId],
    queryFn: async () => (await api.get(`/post/${postId}`)).data,
    enabled: Number.isFinite(postId),
  });

  // Keep the comment count in every list in sync with this page.
  const bumpCount = (delta: number) =>
    POST_QUERY_KEYS.filter((k) => k[0] !== "post").forEach((key) =>
      queryClient.setQueriesData<CachedPosts>({ queryKey: key }, (old) =>
        mapCachedPosts(old, (posts) =>
          posts.map((p) =>
            p.id === postId
              ? { ...p, commentsCount: Math.max(0, p.commentsCount + delta) }
              : p,
          ),
        ),
      ),
    );

  const addComment = useMutation({
    mutationFn: async (content: string) =>
      (await api.post<Comment>(`/comment/${postId}`, { content })).data,
    onSuccess: (comment) => {
      queryClient.setQueryData<Post>(["post", postId], (p) =>
        p
          ? {
              ...p,
              comments: [...p.comments, comment],
              commentsCount: p.commentsCount + 1,
            }
          : p,
      );
      bumpCount(1);
      setReply("");
    },
    onError: (error) =>
      toast(apiErrorMessage(error, "Couldn't post your reply"), "error"),
  });

  const deleteComment = useMutation({
    mutationFn: (commentId: number) => api.delete(`/comment/${commentId}`),
    onSuccess: (_res, commentId) => {
      queryClient.setQueryData<Post>(["post", postId], (p) =>
        p
          ? {
              ...p,
              comments: p.comments.filter((c) => c.id !== commentId),
              commentsCount: Math.max(0, p.commentsCount - 1),
            }
          : p,
      );
      bumpCount(-1);
      toast("Comment deleted");
    },
    onError: () => toast("Couldn't delete the comment", "error"),
  });

  const submitReply = () => {
    const text = reply.trim();
    if (text && text.length <= 200) addComment.mutate(text);
  };

  const notFound = axios.isAxiosError(error) && error.response?.status === 404;

  return (
    <Page title="Post" back>
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 size={26} className="animate-spin text-primary" />
        </div>
      ) : !post ? (
        <div className="px-6 py-16 text-center">
          <h2 className="text-xl font-bold">
            {notFound ? "This post doesn't exist" : "Couldn't load this post"}
          </h2>
          <p className="mt-2 text-steel">
            {notFound
              ? "It may have been deleted."
              : "Please try again in a moment."}
          </p>
          <Link to="/" className="btn-secondary mt-5">
            Back to Home
          </Link>
        </div>
      ) : (
        <>
          <PostCard post={post} currentUserId={user?.userId} variant="detail" />

          {/* Reply box */}
          <div className="flex gap-3 border-b border-hairline-soft px-4 py-3">
            <Avatar src={profile?.profilePic} name={username} size={40} />
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitReply()}
                maxLength={200}
                placeholder={`Reply to @${post.username}`}
                aria-label="Write a reply"
                className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-ink-deep outline-none placeholder:text-stone"
              />
              <button
                onClick={submitReply}
                disabled={!reply.trim() || addComment.isPending}
                className="btn-primary btn-compact"
              >
                {addComment.isPending ? "…" : "Reply"}
              </button>
            </div>
          </div>

          {post.comments.length === 0 ? (
            <p className="px-6 py-12 text-center text-steel">
              No replies yet. Start the conversation!
            </p>
          ) : (
            <ul>
              {post.comments.map((comment) => {
                const isMine = comment.userId === Number(user?.userId);
                const href = isMine ? "/myprofile" : `/user/${comment.userId}`;
                return (
                  <li
                    key={comment.id}
                    className="flex gap-3 border-b border-hairline-soft px-4 py-3"
                  >
                    <Link
                      to={href}
                      className="shrink-0"
                      aria-label={`${comment.username}'s profile`}
                    >
                      <Avatar
                        src={comment.profilePic}
                        name={comment.username}
                        size={40}
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="flex min-w-0 items-center gap-1.5 text-[15px]">
                          <Link
                            to={href}
                            className="truncate font-bold text-ink-deep hover:underline"
                          >
                            {comment.username}
                          </Link>
                          <time
                            dateTime={comment.createdAt}
                            title={fullDate(comment.createdAt)}
                            className="shrink-0 text-stone"
                          >
                            {timeAgo(comment.createdAt)}
                          </time>
                        </p>
                        {isMine && (
                          <div className="-mr-2 -mt-2">
                            <Menu
                              label="Comment options"
                              trigger={<MoreHorizontal size={18} />}
                              items={[
                                {
                                  label: "Delete comment",
                                  icon: <Trash2 size={17} />,
                                  danger: true,
                                  onSelect: () =>
                                    deleteComment.mutate(comment.id),
                                },
                              ]}
                            />
                          </div>
                        )}
                      </div>
                      <p className="text-[13px] text-stone">
                        Replying to{" "}
                        <span className="text-primary-deep">
                          @{post.username}
                        </span>
                      </p>
                      <RichText
                        text={comment.content}
                        className="mt-1 text-[15px] text-ink"
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </Page>
  );
}
