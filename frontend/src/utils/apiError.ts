import axios from "axios";

/**
 * The server's own explanation for a refused request (validation errors,
 * "You can't message this person", "You're doing that too often…"),
 * or `fallback` for anything else.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback;
  const { status, data } = error.response ?? {};
  if (!status || ![400, 403, 404, 409, 429].includes(status)) return fallback;
  if (typeof data === "string" && data.trim()) return data;
  if (data && typeof data === "object") {
    if ("error" in data && typeof data.error === "string") return data.error;
    // ASP.NET validation errors: { errors: { Password: ["…"] } }
    if ("errors" in data && data.errors && typeof data.errors === "object") {
      const first = Object.values(
        data.errors as Record<string, string[]>,
      )[0]?.[0];
      if (first) return first;
    }
  }
  return fallback;
}
