import { useSyncExternalStore } from "react";

// The API runs on a free Render instance that sleeps when idle. While it wakes
// (up to a minute or so) Render answers 502/503/504 without the request ever
// reaching the app, so those requests are safe to send again — even POSTs.

const WAKING_STATUSES = new Set([502, 503, 504]);

/** Waits between attempts: about 75 seconds in total. */
export const WAKE_RETRY_DELAYS = [
  2000, 3000, 5000, 5000, 10000, 10000, 10000, 15000, 15000,
];

export function isServerWaking(error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  return status !== undefined && WAKING_STATUSES.has(status);
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Tiny store so the UI can show "waking up the server" without an effect.
let waking = false;
const listeners = new Set<() => void>();

export function setServerWaking(value: boolean) {
  if (waking === value) return;
  waking = value;
  listeners.forEach((l) => l());
}

export function useServerWaking() {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => waking,
  );
}

/** Runs fn, retrying while the server is waking up. */
export async function retryWhileWaking<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const result = await fn();
      setServerWaking(false);
      return result;
    } catch (error) {
      if (!isServerWaking(error) || attempt >= WAKE_RETRY_DELAYS.length) {
        setServerWaking(false);
        throw error;
      }
      setServerWaking(true);
      await wait(WAKE_RETRY_DELAYS[attempt]);
    }
  }
}
