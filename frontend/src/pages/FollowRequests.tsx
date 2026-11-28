import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import { type FollowRequest } from "../types/Follow";
import api from "../Api";
import { Link } from "react-router-dom";

async function fetchFollowRequests(): Promise<FollowRequest[]> {
  const response = await api.get("/follow/requests");
  return response.data;
}

export default function FollowRequests() {
  const queryClient = useQueryClient();

  const {
    data: followRequests = [],
    isLoading,
    isError,
  } = useQuery<FollowRequest[]>({
    queryKey: ["followRequests"],
    queryFn: fetchFollowRequests,
  });

  const acceptMutation = useMutation({
    mutationFn: (followerId: number) =>
      api.patch(`/follow/${followerId}/accept`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["followRequests"] });
    },
  });

  if (isLoading)
    return <p className="text-center mt-8 text-steel">Loading...</p>;
  if (isError)
    return (
      <p className="text-center mt-8 text-critical">Failed to load requests.</p>
    );

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-8">
      <h1 className="page-title mb-6">Follow Requests</h1>
      {followRequests.length === 0 ? (
        <p className="card px-6 py-10 text-center text-steel">
          No follow requests found.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {followRequests.map((request) => (
            <li key={request.id} className="card flex items-center gap-4 p-4">
              <img
                src={request.profilePic || "/default-avatar.png"}
                alt={request.username}
                className="avatar h-12 w-12"
              />
              <div className="flex-1 min-w-0">
                <p className="truncate font-bold text-ink-deep hover:underline">
                  <Link to={`/user/${request.id}`}>{request.username}</Link>
                </p>
                <p className="text-sm text-steel">
                  {new Date(request.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => acceptMutation.mutate(request.followerId)}
                disabled={acceptMutation.isPending}
                className="btn-primary btn-compact"
              >
                {acceptMutation.isPending ? "Accepting..." : "Accept"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
