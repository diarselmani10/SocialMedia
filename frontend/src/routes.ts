// Page modules loaded on demand, so the first visit downloads only what the
// home feed needs. Shared by App.tsx (React.lazy) and the idle prefetch.
export const pages = {
  explore: () => import("./pages/Explore"),
  notifications: () => import("./pages/Notifications"),
  messages: () => import("./pages/Messages"),
  profile: () => import("./pages/ProfilePage"),
  post: () => import("./pages/PostDetail"),
  tag: () => import("./pages/TagPage"),
  connections: () => import("./pages/Connections"),
  mention: () => import("./pages/MentionRedirect"),
  notFound: () => import("./pages/NotFound"),
  login: () => import("./pages/Login"),
  register: () => import("./pages/Register"),
};

/** The page module for a URL, so it can start downloading before React renders. */
function loaderFor(path: string): (() => Promise<unknown>) | null {
  if (path === "/") return null; // Home is in the main bundle
  if (path.startsWith("/explore")) return pages.explore;
  if (path.startsWith("/notifications")) return pages.notifications;
  if (path.startsWith("/messages")) return pages.messages;
  if (path.startsWith("/myprofile") || path.startsWith("/user/"))
    return pages.profile;
  if (path.startsWith("/post/")) return pages.post;
  if (path.startsWith("/tag/")) return pages.tag;
  if (path.startsWith("/followers") || path.startsWith("/following"))
    return pages.connections;
  if (path.startsWith("/u/")) return pages.mention;
  if (path.startsWith("/login")) return pages.login;
  if (path.startsWith("/register")) return pages.register;
  return null;
}

/**
 * Start fetching the page for the current URL right away, in parallel with the
 * session check, instead of waiting until the router renders it.
 */
export function preloadCurrentPage() {
  void loaderFor(window.location.pathname)?.().catch(() => {});
}

/**
 * A few seconds after the current page has loaded, when the browser is idle,
 * fetch the other pages in the background so later navigation is instant.
 * The delay keeps it from competing with the first page's own data.
 */
export function prefetchPagesWhenIdle() {
  const run = () => {
    for (const load of Object.values(pages)) void load().catch(() => {});
  };
  const idle = (cb: () => void) =>
    "requestIdleCallback" in window
      ? window.requestIdleCallback(cb, { timeout: 4000 })
      : setTimeout(cb, 2000);
  const later = () => setTimeout(() => idle(run), 3000);
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
}
