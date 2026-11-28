import api from "../Api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { type Following } from "../types/Follow";
import { Link } from "react-router-dom";

async function fetchFollowing(): Promise<Following[]> {
  const response = await api.get("/follow/following");
  return response.data;
}

export default function Following() {
  const queryClient = useQueryClient();

  const {
    data: following = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["following"],
    queryFn: fetchFollowing,
  });

  const unfollowMutation = useMutation({
    mutationFn: (followingId: number) => api.delete(`/follow/${followingId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["following"] });
    },
  });

  if (isLoading)
    return <p className="text-center mt-8 text-steel">Loading...</p>;
  if (isError)
    return <p className="text-center mt-8 text-critical">Failed to load.</p>;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-8">
      <h1 className="page-title mb-6">Following</h1>
      {following.length === 0 ? (
        <p className="card px-6 py-10 text-center text-steel">
          You are not following anyone yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {following.map((user) => (
            <li
              key={user.followingId}
              className="card flex items-center gap-4 p-4"
            >
              <img
                src={user.profilePic || "/default-avatar.png"}
                alt={user.username}
                className="avatar h-12 w-12"
              />
              <span className="flex-1 truncate font-bold text-ink-deep hover:underline">
                {" "}
                <Link to={`/user/${user.followingId}`}>{user.username}</Link>
              </span>
              <button
                onClick={() => unfollowMutation.mutate(user.followingId)}
                disabled={unfollowMutation.isPending}
                className="btn-danger btn-compact"
              >
                {unfollowMutation.isPending ? "Unfollowing..." : "Unfollow"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
