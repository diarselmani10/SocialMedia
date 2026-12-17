import { jwtDecode } from "jwt-decode";
import axios from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { AuthContext } from "./AuthContext.js";
import type { AuthContextType, DecodedToken, User } from "../types/Auth.ts";
import { refreshAccessToken } from "../Api";
import { setAccessToken } from "../tokenStore";
import { API_ORIGIN } from "../apiBase";

const SESSION_KEY = ["session"] as const;

function userFromToken(token: string): User {
  const decoded: DecodedToken = jwtDecode(token);
  return {
    // The JWT carries the id as a string; normalise so cache keys like ["user", id] match.
    userId: Number(decoded.userId),
    username: decoded.username,
    email: decoded.email,
  };
}

/**
 * The access token is kept in memory only, so on page load we ask the server
 * for a fresh one using the httpOnly refresh cookie. The signed-in user lives
 * in the query cache under ["session"]; login and logout just write to it.
 */
async function restoreSession(): Promise<User | null> {
  try {
    return userFromToken(await refreshAccessToken());
  } catch {
    // No valid refresh cookie: the user simply isn't logged in.
    setAccessToken(null);
    return null;
  }
}

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();

  const { data: user = null, isPending } = useQuery({
    queryKey: SESSION_KEY,
    queryFn: restoreSession,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const setUser = (next: User | null) =>
    queryClient.setQueryData<User | null>(SESSION_KEY, next);

  const login = (token: string) => {
    setAccessToken(token);
    setUser(userFromToken(token));
  };

  const logout = async () => {
    try {
      await axios.post(
        `${API_ORIGIN}/api/auth/logout`,
        {},
        { withCredentials: true },
      );
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      setAccessToken(null);
      setUser(null);
      // Drop everything else cached for this account (feeds, messages, profiles).
      queryClient.removeQueries({
        predicate: (q) => q.queryKey[0] !== SESSION_KEY[0],
      });
    }
  };

  const value: AuthContextType = {
    user,
    login,
    logout,
    setUser,
    loading: isPending,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
