import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, X } from "lucide-react";
import axios from "axios";
import api from "../Api";
import Avatar from "./Avatar";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { useToast } from "../context/ToastContext";
import type { Post } from "../types/Home";
import type { PostPages } from "../hooks/usePostList";

const MAX_LENGTH = 2000;

async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.post("/post/upload", formData);
  return response.data.url;
}

/** Circular character counter, shown once you get close to the limit. */
function CharRing({ length }: { length: number }) {
  const ratio = Math.min(length / MAX_LENGTH, 1);
  const remaining = MAX_LENGTH - length;
  const r = 9;
  const c = 2 * Math.PI * r;
  const color =
    remaining < 0
      ? "text-critical"
      : remaining <= 100
        ? "text-[#f59e0b]"
        : "text-primary";
  return (
    <div
      className="flex items-center gap-1.5"
      aria-label={`${remaining} characters left`}
    >
      {remaining <= 100 && (
        <span className={`text-xs font-semibold ${color}`}>{remaining}</span>
      )}
      <svg width="24" height="24" viewBox="0 0 24 24" className="-rotate-90">
        <circle
          cx="12"
          cy="12"
          r={r}
          fill="none"
          strokeWidth="2.5"
          className="stroke-hairline"
        />
        <circle
          cx="12"
          cy="12"
          r={r}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          className={`${color} transition-[stroke-dashoffset]`}
        />
      </svg>
    </div>
  );
}

export default function Composer({
  autoFocus = false,
  onPosted,
  compact = false,
}: {
  autoFocus?: boolean;
  onPosted?: () => void;
  /** Inline on the feed: smaller until focused. */
  compact?: boolean;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { id: myId, username, profile } = useCurrentUser();
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [focused, setFocused] = useState(autoFocus);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Grow the textarea with its content.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 400)}px`;
  }, [content]);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const reset = () => {
    setContent("");
    setImageFile(null);
    setImagePreview(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const postMutation = useMutation({
    mutationFn: async () => {
      const imageUrl = imageFile ? await uploadImage(imageFile) : null;
      const response = await api.post<Post>("/post", {
        content: content.trim(),
        imageUrl,
      });
      return response.data;
    },
    onSuccess: (created) => {
      const newPost: Post = {
        ...created,
        likesCount: 0,
        isLikedByCurrentUser: false,
        commentsCount: 0,
        comments: [],
      };
      // Show it at the top of both feeds right away.
      for (const key of [["posts"], ["explorePosts"]]) {
        queryClient.setQueryData<PostPages>(key, (prev) =>
          prev
            ? {
                ...prev,
                pages: [
                  [newPost, ...(prev.pages[0] ?? [])],
                  ...prev.pages.slice(1),
                ],
              }
            : prev,
        );
      }
      queryClient.invalidateQueries({ queryKey: ["userPosts", myId] });
      queryClient.invalidateQueries({ queryKey: ["user", myId] });
      queryClient.invalidateQueries({ queryKey: ["trendingTags"] });
      queryClient.invalidateQueries({ queryKey: ["tagPosts"] });
      queryClient.invalidateQueries({ queryKey: ["moments"] });
      reset();
      setFocused(false);
      toast("Your post is live");
      onPosted?.();
    },
    onError: (error) => {
      // A 400 carries a specific reason (e.g. "That file isn't a valid … image").
      const reason =
        axios.isAxiosError(error) &&
        error.response?.status === 400 &&
        typeof error.response.data === "string"
          ? error.response.data
          : "Couldn't publish your post. Please try again.";
      toast(reason, "error");
    },
  });

  const trimmed = content.trim();
  const tooLong = content.length > MAX_LENGTH;
  const canPost =
    (trimmed.length > 0 || !!imageFile) && !tooLong && !postMutation.isPending;
  const expanded = !compact || focused || content.length > 0 || !!imageFile;

  return (
    <div className="flex gap-3">
      <Avatar src={profile?.profilePic} name={username} size={44} />
      <div className="min-w-0 flex-1">
        <textarea
          ref={textareaRef}
          autoFocus={autoFocus}
          rows={expanded ? 3 : 1}
          value={content}
          onFocus={() => setFocused(true)}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && canPost)
              postMutation.mutate();
          }}
          placeholder="What's happening?"
          aria-label="Write a post"
          className="w-full resize-none bg-transparent pt-2.5 text-lg leading-snug text-ink-deep outline-none placeholder:text-stone"
        />

        {imagePreview && (
          <div className="relative mt-2">
            <img
              src={imagePreview}
              alt="Selected image"
              className="max-h-80 w-full rounded-2xl border border-hairline-soft object-cover"
            />
            <button
              type="button"
              onClick={() => {
                setImageFile(null);
                setImagePreview(null);
                if (fileRef.current) fileRef.current.value = "";
              }}
              aria-label="Remove image"
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/80"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {expanded && (
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-hairline-soft pt-2">
            <div className="-ml-2 flex items-center">
              <label
                className="icon-btn cursor-pointer text-primary hover:bg-primary-soft hover:text-primary"
                title="Add a photo"
              >
                <ImagePlus size={20} />
                <span className="sr-only">Add a photo</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    if (file && file.size > 5 * 1024 * 1024) {
                      toast("Images must be 5 MB or smaller", "error");
                      e.target.value = "";
                      return;
                    }
                    setImageFile(file);
                    setImagePreview(file ? URL.createObjectURL(file) : null);
                  }}
                />
              </label>
            </div>
            <div className="flex items-center gap-3">
              {content.length > 0 && <CharRing length={content.length} />}
              <button
                type="button"
                onClick={() => postMutation.mutate()}
                disabled={!canPost}
                className="btn-primary btn-compact h-9 px-5"
              >
                {postMutation.isPending ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : null}
                Post
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
