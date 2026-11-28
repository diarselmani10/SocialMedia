import api from "../Api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Follower } from "../types/Follow";
import { Link } from "react-router-dom";

async function fetchFollowers(): Promise<Follower[]> {
  const response = await api.get("/follow/followers");
  return response.data;
}

export default function Followers() {
  const queryClient = useQueryClient();

  const {
    data: followers = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["followers"],
    queryFn: fetchFollowers,
  });

  const unfollowMutation = useMutation({
    mutationFn: (followerId: number) =>
      api.delete(`/follow/followers/${followerId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["followers"] });
    },
  });

  if (isLoading)
    return <p className="text-center mt-8 text-steel">Loading...</p>;
  if (isError)
    return <p className="text-center mt-8 text-critical">Failed to load.</p>;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-8">
      <h1 className="page-title mb-6">Followers</h1>
      {followers.length === 0 ? (
        <p className="card px-6 py-10 text-center text-steel">
          You have no followers yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {followers.map((follower) => (
            <li
              key={follower.followerId}
              className="card flex items-center gap-4 p-4"
            >
              <img
                src={follower.profilePic || "/default-avatar.png"}
                alt={follower.username}
                className="avatar h-12 w-12"
              />
              <span className="flex-1 truncate font-bold text-ink-deep hover:underline">
                {" "}
                <Link to={`/user/${follower.followerId}`}>
                  {follower.username}
                </Link>
              </span>
              <button
                onClick={() => unfollowMutation.mutate(follower.followerId)}
                disabled={unfollowMutation.isPending}
                className="btn-danger btn-compact"
              >
                {unfollowMutation.isPending ? "Removing..." : "Remove"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
