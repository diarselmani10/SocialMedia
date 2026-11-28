import { useQuery } from "@tanstack/react-query";
import api from "../Api";
import { useAuth } from "../context/useAuth";
import type { UserProfile } from "../types/UserProfile";

export async function fetchUserProfile(id: number): Promise<UserProfile> {
  const response = await api.get(`/user/${id}`);
  return response.data;
}

/** The signed-in user's profile (avatar, counts). Shares the ["user", id] cache with profile pages. */
export function useCurrentUser() {
  const { user } = useAuth();
  const id = user ? Number(user.userId) : undefined;
  const query = useQuery<UserProfile>({
    queryKey: ["user", id],
    queryFn: () => fetchUserProfile(id!),
    enabled: !!id,
    staleTime: 60_000,
  });
  return { id, username: user?.username ?? "", profile: query.data };
}
