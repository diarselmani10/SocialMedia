import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { getAccessToken, setAccessToken } from "./tokenStore";
import { API_ORIGIN } from "./apiBase";
import {
  isServerWaking,
  retryWhileWaking,
  setServerWaking,
  wait,
  WAKE_RETRY_DELAYS,
} from "./serverWake";

const api = axios.create({
  baseURL: API_ORIGIN + "/api",
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string> | null = null;

// Shared by the 401 interceptor and AuthProvider's startup check, so parallel
// callers trigger a single /auth/refresh request (refresh tokens are single-use).
export async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = retryWhileWaking(() =>
      axios.post(
        API_ORIGIN + "/api/auth/refresh",
        {},
        { withCredentials: true },
      ),
    )
      .then((res) => {
        const newToken = res.data.accessToken;
        setAccessToken(newToken);
        return newToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/** For the chat socket: the current token, or a new one if it's about to expire. */
export async function getFreshAccessToken(): Promise<string> {
  const token = getAccessToken();
  const expiresAt = token ? (jwtDecode(token).exp ?? 0) * 1000 : 0;
  return token && expiresAt > Date.now() + 30_000
    ? token
    : refreshAccessToken();
}

api.interceptors.response.use(
  (response) => {
    setServerWaking(false);
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Server asleep: wait and send the same request again.
    const tries: number = originalRequest?._wakeTries ?? 0;
    if (
      originalRequest &&
      isServerWaking(error) &&
      tries < WAKE_RETRY_DELAYS.length
    ) {
      originalRequest._wakeTries = tries + 1;
      setServerWaking(true);
      await wait(WAKE_RETRY_DELAYS[tries]);
      return api(originalRequest);
    }
    if (isServerWaking(error)) setServerWaking(false);

    if (
      error.response &&
      error.response.status === 401 &&
      !originalRequest._retry &&
      // A 401 from login/register/Google sign-in means bad credentials, not an
      // expired session — let the page show the error instead of redirecting.
      !/\/auth\/(refresh|login|register|google)/.test(originalRequest.url ?? "")
    ) {
      originalRequest._retry = true;

      try {
        const newToken = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        console.error("Refresh token failed:", refreshError);
        setAccessToken(null);
        window.location.href = "/login";
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export default api;
