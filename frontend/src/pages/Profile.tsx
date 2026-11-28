import api from "../Api";
import { useAuth } from "../context/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import PostCard from "../components/PostCard";
import LoadMoreButton from "../components/LoadMoreButton";
import { usePostList } from "../hooks/usePostList";
import { Link } from "react-router-dom";

interface UserProfile {
  id: number;
  username: string;
  profilePic: string | null;
  bio: string | null;
  createdAt: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
}

async function fetchUserProfile(id: number): Promise<UserProfile> {
  const response = await api.get(`/user/${id}`);
  return response.data;
}

export default function Profile() {
  const { user } = useAuth();
  const id = user?.userId;
  const queryClient = useQueryClient();

  const [isEditing, setIsEditing] = useState(false);
  const [bio, setBio] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
  } = useQuery<UserProfile>({
    queryKey: ["user", id],
    queryFn: () => fetchUserProfile(id!),
    enabled: !!id,
  });

  const {
    posts,
    isLoading: postsLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = usePostList(["userPosts", id], `/post/user/${id}`, !!id);

  async function uploadImage(file: File): Promise<string> {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post("/post/upload", formData);
    return response.data.url;
  }

  const editProfileMutation = useMutation({
    mutationFn: async () => {
      let profilePic = profile?.profilePic ?? null;
      if (imageFile) {
        profilePic = await uploadImage(imageFile);
      }
      const response = await api.patch("/user", { bio, profilePic });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", id] });
      setIsEditing(false);
      setImageFile(null);
      setImagePreview(null);
    },
  });

  if (profileLoading || postsLoading)
    return <p className="mt-16 text-center text-steel">Loading profile…</p>;
  if (profileError || !profile)
    return <p className="mt-8 text-center text-steel">User not found</p>;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-8">
      <div className="card mb-8 overflow-hidden">
        <div
          className="h-28 bg-gradient-to-br from-primary via-[#a66cff] to-accent sm:h-36"
          aria-hidden="true"
        />
        <div className="flex items-start gap-4 px-5 pb-6 sm:gap-6 sm:px-8">
          <div className="relative shrink-0">
            <img
              src={imagePreview || profile.profilePic || "/default-avatar.png"}
              className="avatar -mt-12 h-24 w-24 ring-4 sm:h-28 sm:w-28"
            />
            {isEditing && (
              <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-surface bg-primary text-sm font-bold text-white">
                +
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setImageFile(file);
                    setImagePreview(file ? URL.createObjectURL(file) : null);
                  }}
                />
              </label>
            )}
          </div>

          <div className="min-w-0 flex-1 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="truncate text-2xl font-extrabold sm:text-3xl">
                {profile.username}
              </h1>
              {!isEditing ? (
                <button
                  onClick={() => {
                    setIsEditing(true);
                    setBio(profile.bio || "");
                  }}
                  className="btn-secondary btn-compact"
                >
                  Edit profile
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => editProfileMutation.mutate()}
                    disabled={editProfileMutation.isPending}
                    className="btn-primary btn-compact"
                  >
                    {editProfileMutation.isPending ? "Saving..." : "Save"}
                  </button>
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      setImageFile(null);
                      setImagePreview(null);
                    }}
                    className="btn-ghost btn-compact"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {isEditing ? (
              <textarea
                className="input mt-3 h-auto py-3"
                rows={2}
                placeholder="Write a bio..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            ) : (
              <p className="mt-1 text-base text-charcoal">
                {profile.bio || "No bio yet"}
              </p>
            )}

            <div className="mt-4 flex gap-6 text-sm text-steel">
              <span>
                <strong className="text-ink-deep">
                  {profile.followersCount}
                </strong>{" "}
                <Link
                  to="/followers"
                  className="underline-offset-2 hover:underline"
                >
                  followers
                </Link>
              </span>
              <span>
                <strong className="text-ink-deep">
                  {profile.followingCount}
                </strong>{" "}
                <Link
                  to="/following"
                  className="underline-offset-2 hover:underline"
                >
                  following
                </Link>
              </span>
              <span>
                <strong className="text-ink-deep">{profile.postsCount}</strong>{" "}
                posts
              </span>
            </div>
          </div>
        </div>
      </div>

      <h2 className="mb-4 text-xl font-bold">Posts</h2>
      {posts.length === 0 ? (
        <p className="card px-6 py-10 text-center text-steel">No posts yet.</p>
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            queryKey={["userPosts", id]}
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
  );
}
