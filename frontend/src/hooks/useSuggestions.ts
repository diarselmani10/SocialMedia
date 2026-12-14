import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../Api";
import type { Friend } from "../types/UserProfile";
import type { TrendingTag } from "../types/Home";

/** People you don't follow yet (with "follows you" / "requested" flags). */
export function useSuggestions() {
  return useQuery<Friend[]>({
    queryKey: ["availableFriends"],
    queryFn: async () => (await api.get("/follow/available-friends")).data,
    staleTime: 60_000,
  });
}

export function useFollowUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => api.post(`/follow/${userId}`),
    onSuccess: (res, userId) => {
      const followedNow = res.data?.status === "following";
      // Show "Requested" in place. The server leaves requested people out of
      // suggestions, so they drop off the list the next time it refreshes.
      queryClient.setQueryData<Friend[]>(["availableFriends"], (list) =>
        list?.map((f) =>
          f.id === userId ? { ...f, isPending: true, followedNow } : f,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["user", userId] });
      if (followedNow) queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
  });
}

export function useTrendingTags(limit = 8) {
  return useQuery<TrendingTag[]>({
    queryKey: ["trendingTags", limit],
    queryFn: async () =>
      (await api.get("/post/trending", { params: { limit } })).data,
    staleTime: 60_000,
  });
}
