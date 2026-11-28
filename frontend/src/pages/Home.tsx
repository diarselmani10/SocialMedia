import { useState, useEffect } from "react";
import api from "../Api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/useAuth";
import type { SearchUser, Friend } from "../types/UserProfile";
import PostCard from "../components/PostCard";
import { ImagePlus, Search, Sparkles, X } from "lucide-react";
import LoadMoreButton from "../components/LoadMoreButton";
import { usePostList, type PostPages } from "../hooks/usePostList";
import { Link } from "react-router-dom";

async function searchUsers(query: string): Promise<SearchUser[]> {
  const response = await api.get(`/user/search?query=${query}`);
  return response.data;
}

export default function Home() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(searchQuery);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const {
    posts,
    isLoading,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = usePostList(["posts"], "/post");

  const addPostMutation = useMutation({
    mutationFn: async () => {
      let imageUrl = null;
      if (imageFile) {
        imageUrl = await uploadImage(imageFile);
      }
      return api.post("/post", { content, imageUrl });
    },
    onSuccess: (response) => {
      const newPost = { ...response.data, comments: [] };
      queryClient.setQueryData<PostPages>(["posts"], (prev) =>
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
      setContent("");
      setImageFile(null);
      setImagePreview(null);
      setShowForm(false);
    },
  });

  const { data: searchedUsers = [] } = useQuery<SearchUser[]>({
    queryKey: ["searchedUsers", debouncedSearchQuery],
    queryFn: () => searchUsers(debouncedSearchQuery),
    enabled: debouncedSearchQuery.length > 0,
  });

  const { data: availableFriends = [] } = useQuery({
    queryKey: ["availableFriends"],
    queryFn: () => api.get("/follow/available-friends").then((r) => r.data),
  });

  const followMutation = useMutation({
    mutationFn: (friendId: number) => api.post(`/follow/${friendId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["availableFriends"] });
    },
  });

  async function uploadImage(file: File): Promise<string> {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post("/post/upload", formData);
    return response.data.url;
  }

  const avatarFallback = "/default-avatar.png";

  return (
    <div className="mx-auto flex max-w-6xl gap-8 px-4 py-6 md:py-8">
      <div className="mx-auto w-full min-w-0 max-w-[620px] flex-1">
        {/* Composer */}
        <section className="card mb-6 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-base font-bold text-white">
              {user?.username?.[0]?.toUpperCase() ?? "?"}
            </div>
            {showForm ? (
              <textarea
                autoFocus
                className="min-h-24 w-full resize-none bg-transparent pt-2.5 text-base text-ink-deep outline-none placeholder:text-stone"
                placeholder={`What's on your mind, ${user?.username ?? "friend"}?`}
                value={content}
                maxLength={2000}
                onChange={(e) => setContent(e.target.value)}
              />
            ) : (
              <button
                onClick={() => setShowForm(true)}
                className="h-11 min-w-0 flex-1 truncate rounded-full bg-surface-soft px-5 text-left text-stone transition hover:bg-surface-strong"
              >
                What's on your mind, {user?.username ?? "friend"}?
              </button>
            )}
          </div>

          {showForm && (
            <>
              {imagePreview && (
                <div className="relative mt-3">
                  <img
                    src={imagePreview}
                    alt="Selected image preview"
                    className="max-h-72 w-full rounded-2xl object-cover"
                  />
                  <button
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview(null);
                    }}
                    aria-label="Remove image"
                    className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/80"
                  >
                    <X size={16} />
                  </button>
                </div>
              )}

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-hairline-soft pt-3">
                <label className="btn-ghost btn-compact cursor-pointer border-transparent">
                  <ImagePlus size={18} className="text-primary" />
                  Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setImageFile(file);
                      setImagePreview(file ? URL.createObjectURL(file) : null);
                    }}
                  />
                </label>
                <div className="flex items-center gap-2">
                  {content.length > 1800 && (
                    <span className="text-xs text-stone">
                      {2000 - content.length}
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setShowForm(false);
                      setContent("");
                      setImageFile(null);
                      setImagePreview(null);
                    }}
                    className="btn-ghost btn-compact border-transparent"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => addPostMutation.mutate()}
                    disabled={
                      addPostMutation.isPending ||
                      (!content.trim() && !imageFile)
                    }
                    className="btn-primary btn-compact"
                  >
                    {addPostMutation.isPending ? "Posting…" : "Post"}
                  </button>
                </div>
              </div>
              {addPostMutation.isError && (
                <p className="alert-error mt-3">
                  Couldn't publish your post. Please try again.
                </p>
              )}
            </>
          )}
        </section>

        {isLoading ? (
          <div className="space-y-4" aria-label="Loading posts">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card animate-pulse p-6">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-surface-soft" />
                  <div className="h-3 w-32 rounded-full bg-surface-soft" />
                </div>
                <div className="mt-4 h-3 w-full rounded-full bg-surface-soft" />
                <div className="mt-2 h-3 w-2/3 rounded-full bg-surface-soft" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <p className="alert-error">
            Couldn't load posts. Refresh the page to try again.
          </p>
        ) : posts.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-deep">
              <Sparkles size={26} />
            </span>
            <h2 className="text-xl font-bold">Your feed is quiet</h2>
            <p className="max-w-xs text-sm text-steel">
              Share your first post, or follow people to see what they're up to.
            </p>
            <Link to="/addfriends" className="btn-secondary mt-2">
              Find people
            </Link>
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              queryKey={["posts"]}
              currentUserId={user?.userId}
            />
          ))
        )}
        <LoadMoreButton
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onClick={() => fetchNextPage()}
        />
      </div>

      <aside className="hidden w-80 shrink-0 lg:block">
        <div className="sticky top-24 space-y-5">
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone"
            />
            <input
              type="search"
              placeholder="Search people"
              aria-label="Search people"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-pill h-11 pl-11"
            />
            {searchedUsers.length > 0 && searchQuery.length > 0 && (
              <div className="absolute left-0 top-full z-20 mt-2 w-full overflow-hidden rounded-2xl border border-hairline-soft bg-surface p-1.5 shadow-float">
                {searchedUsers.map((u) => (
                  <Link
                    key={u.id}
                    to={`/user/${u.id}`}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-surface-soft"
                  >
                    <img
                      src={u.profilePic || avatarFallback}
                      alt=""
                      className="avatar h-9 w-9"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink-deep">
                        {u.username}
                      </p>
                      {u.bio && (
                        <p className="truncate text-xs text-steel">{u.bio}</p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Who to follow</h2>
              <Link
                to="/addfriends"
                className="text-sm font-semibold text-primary-deep hover:underline"
              >
                See all
              </Link>
            </div>
            {availableFriends.length === 0 ? (
              <p className="text-sm text-steel">
                You're following everyone. Nice!
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {availableFriends.slice(0, 5).map((friend: Friend) => (
                  <div key={friend.id} className="flex items-center gap-3">
                    <Link to={`/user/${friend.id}`} className="shrink-0">
                      <img
                        src={friend.profilePic || avatarFallback}
                        alt=""
                        className="avatar h-10 w-10"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/user/${friend.id}`}
                        className="block truncate text-sm font-bold text-ink-deep hover:underline"
                      >
                        {friend.username}
                      </Link>
                      <p className="truncate text-xs text-steel">
                        {friend.bio || "New to SocialMedia"}
                      </p>
                    </div>
                    <button
                      onClick={() => followMutation.mutate(friend.id)}
                      disabled={followMutation.isPending}
                      className="btn-secondary btn-compact shrink-0"
                    >
                      Follow
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="px-2 text-xs text-stone">
            © {new Date().getFullYear()} SocialMedia
          </p>
        </div>
      </aside>
    </div>
  );
}
