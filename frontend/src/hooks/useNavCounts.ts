import { useQuery } from "@tanstack/react-query";
import api from "../Api";
import { useAuth } from "../context/useAuth";
import type { FollowRequest } from "../types/Follow";

/** Unread counts for the navigation: bell (notifications + follow requests) and messages. */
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

  // Same cache entry as the Messages page, so opening a chat clears the badge.
  const { data: messages = 0 } = useQuery({
    queryKey: ["conversations"],
    queryFn: async (): Promise<{ unreadCount: number }[]> =>
      (await api.get("/conversations")).data,
    select: (list) => list.reduce((sum, c) => sum + c.unreadCount, 0),
    refetchInterval: 60_000,
    enabled: !!user,
  });

  return {
    activity: unread + requests.length,
    requests: requests.length,
    messages,
  };
}
