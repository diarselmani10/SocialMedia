// In production, REST calls go to the same origin (/api/...), and Vercel
// forwards them to the backend (see vercel.json). That makes the refresh-token
// cookie a first-party cookie, so browsers that block third-party cookies
// (Firefox, Safari) keep you logged in after a page reload.
//
// SignalR still connects straight to the backend: Vercel can't proxy
// WebSockets, and the hub authenticates with the access token, not the cookie.
export const API_ORIGIN: string = import.meta.env.PROD
  ? ""
  : import.meta.env.VITE_API_URL;

export const HUB_ORIGIN: string = import.meta.env.VITE_API_URL;
