import api from "../Api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";

interface Friend {
  id: number;
  username: string;
  profilePic: string | null;
  bio: string | null;
  followsYou: boolean; // 👈 add this
}

async function fetchAvailableFriends(): Promise<Friend[]> {
  const response = await api.get("/follow/available-friends");
  return response.data;
}

export default function AddFriends() {
  const queryClient = useQueryClient();

  const {
    data: friends = [],
    isLoading,
    isError,
  } = useQuery<Friend[]>({
    queryKey: ["availableFriends"],
    queryFn: fetchAvailableFriends,
  });

  const followMutation = useMutation({
    mutationFn: (friendId: number) => api.post(`/follow/${friendId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["availableFriends"] });
    },
  });

  if (isLoading)
    return <p className="text-center mt-8 text-steel">Loading...</p>;
  if (isError)
    return (
      <p className="text-center mt-8 text-critical">Failed to load users.</p>
    );

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-8">
      <h1 className="page-title mb-6">Add Friends</h1>
      {friends.length === 0 ? (
        <p className="card px-6 py-10 text-center text-steel">
          No users to add.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {friends.map((friend) => (
            <div key={friend.id} className="card flex items-center gap-4 p-4">
              <img
                src={friend.profilePic || "/default-avatar.png"}
                alt={friend.username}
                className="avatar h-12 w-12"
              />
              <div className="flex-1 min-w-0">
                <p className="truncate font-bold text-ink-deep hover:underline">
                  <Link to={`/user/${friend.id}`}>{friend.username}</Link>
                </p>
                <p className="text-sm text-steel truncate">
                  {friend.bio || "No bio"}
                </p>
                {friend.followsYou && ( // 👈 "Follows you" badge
                  <span className="mt-1 inline-block rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary-deep">
                    Follows you
                  </span>
                )}
              </div>
              <button
                onClick={() => followMutation.mutate(friend.id)}
                disabled={
                  followMutation.isPending &&
                  followMutation.variables === friend.id
                } // 👈 per-user
                className="btn-primary btn-compact shrink-0"
              >
                {followMutation.isPending &&
                followMutation.variables === friend.id
                  ? "Sending..."
                  : "Follow"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
