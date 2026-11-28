import { useParams, useNavigate } from "react-router-dom";
import api from "../Api";
import { useAuth } from "../context/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import PostCard from "../components/PostCard";
import LoadMoreButton from "../components/LoadMoreButton";
import { usePostList } from "../hooks/usePostList";

interface UserProfile {
  id: number;
  username: string;
  profilePic: string | null;
  bio: string | null;
  createdAt: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  isFollowing: string;
}

async function fetchUserProfile(id: number): Promise<UserProfile> {
  const response = await api.get(`/user/${id}`);
  return response.data;
}

export default function UserProfile() {
  const { id } = useParams<{ id: string }>();
  const numericId = Number(id);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const startConversation = async () => {
    const response = await api.post(`/conversations/${numericId}`);
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
    navigate("/messages", {
      state: { conversationId: response.data.conversationId },
    });
  };
  const isOwner = Number(user?.userId) === numericId;
  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
  } = useQuery<UserProfile>({
    queryKey: ["user", numericId],
    queryFn: () => fetchUserProfile(numericId),
    enabled: !!numericId,
  });

  const {
    posts,
    isLoading: postsLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = usePostList(
    ["userPosts", numericId],
    `/post/user/${numericId}`,
    !!numericId,
  );

  const { mutate: toggleFollow, isPending } = useMutation({
    mutationFn: () =>
      profile?.isFollowing
        ? api.delete(`/follow/${numericId}`)
        : api.post(`/follow/${numericId}`),
    onSuccess: () => {
      // refetch the profile so followersCount + isFollowing update
      queryClient.invalidateQueries({ queryKey: ["user", numericId] });
    },
  });

  if (profileLoading || postsLoading)
    return <p className="mt-16 text-center text-steel">Loading profile…</p>;
  if (profileError || !profile)
    return <p className="mt-8 text-center text-steel">User not found</p>;

  const followLabel = isPending
    ? "..."
    : profile.isFollowing === "pending"
      ? "Pending"
      : profile.isFollowing === "accepted"
        ? "Unfollow"
        : "Follow";

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-8">
      <div className="card mb-8 overflow-hidden">
        <div
          className="h-28 bg-gradient-to-br from-primary via-[#a66cff] to-accent sm:h-36"
          aria-hidden="true"
        />
        <div className="flex items-start gap-4 px-5 pb-6 sm:gap-6 sm:px-8">
          <img
            src={profile.profilePic || "/default-avatar.png"}
            className="avatar -mt-12 h-24 w-24 ring-4 sm:h-28 sm:w-28"
          />
          <div className="min-w-0 flex-1 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="truncate text-2xl font-extrabold sm:text-3xl">
                {profile.username}
              </h1>
              <div className="flex gap-2">
                {!isOwner && (
                  <button
                    onClick={startConversation}
                    className="btn-ghost btn-compact"
                  >
                    Message
                  </button>
                )}
                <button
                  onClick={() => toggleFollow()}
                  disabled={isPending}
                  className={`btn-compact ${
                    profile.isFollowing ? "btn-secondary" : "btn-primary"
                  }`}
                >
                  {followLabel}
                </button>
              </div>
            </div>
            <p className="mt-1 text-base text-charcoal">
              {profile.bio || "No bio yet"}
            </p>
            <div className="mt-4 flex gap-6 text-sm text-steel">
              <span>
                <strong className="text-ink-deep">
                  {profile.followersCount}
                </strong>{" "}
                followers
              </span>
              <span>
                <strong className="text-ink-deep">
                  {profile.followingCount}
                </strong>{" "}
                following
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
            queryKey={["userPosts", numericId]}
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
