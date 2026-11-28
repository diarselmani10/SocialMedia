import { useQuery } from "@tanstack/react-query";
import api from "../Api";
import { useAuth } from "../context/useAuth";
import type { FollowRequest } from "../types/Follow";

/** Unread notifications + pending follow requests, for the bell badge. */
export function useNavCounts() {
  const { user } = useAuth();

  const { data: unread = 0 } = useQuery<number>({
    queryKey: ["unreadNotifications"],
    queryFn: async () =>
      (await api.get("/notifications/unread-count")).data.count,
    refetchInterval: 30_000,
    enabled: !!user,
  });

  const { data: requests = [] } = useQuery<FollowRequest[]>({
    queryKey: ["followRequests"],
    queryFn: async () => (await api.get("/follow/requests")).data,
    refetchInterval: 60_000,
    enabled: !!user,
  });

  return { unread, requests: requests.length, total: unread + requests.length };
}
