# QA report — 2026-11-29

Commit tested: `e41ac39e69f3917446deee4eda6e29651885cced` (main)
Environment: Linux container (Ubuntu 24.04), headless Chromium via Playwright, **local** (backend `http://localhost:5055`, Vite dev server `http://localhost:5173`; the production build was also served with `vite preview` for the L-03 first-paint check). .NET SDK 10.0.115, Node 22.23.5, PostgreSQL 16.15. Desktop viewport 1440×900 unless noted; phone 390×844; tablet 820×1180.

Test data: `scripts/seed-demo.mjs` with `IMG_BASE` pointing to locally served JPEGs, so seeded photo posts have images. Added during the run: 30 text posts by alex tagged `#qafill` (for F-03), a `#cats` post (H-02), pending follow requests from sam and jules (S-03/S-06), and one legacy-style notification row with no actor or post (old-notification check). No application code was changed.

## Summary
Passed: 67 · Failed: 2 · Blocked: 5 (74 test cases)

There is also one failure from checking a checklist item that has no QA.md test case (X-01, below). Observations that aren't failures are listed at the end.

## Automated tests
- `dotnet test`: **Passed**: 126 passed, 0 failed, 0 skipped (`Passed! - Failed: 0, Passed: 126, Skipped: 0, Total: 126, Duration: 2 s`). There were 11 compiler warnings (CS0105, CS8981, CS8618, CS8604) and no errors.
- `npm run lint`: **Passed** (exit 0, no output).
- `npm run build`: **Passed** (exit 0, `✓ built in 347ms`). Warnings only: one chunk over 500 kB, and Rolldown `INVALID_ANNOTATION` in `@microsoft/signalr`.

## Failures

### L-02: Moments row is missing people you follow once your own recent posts fill the first feed page
Severity: **Medium** (works with a workaround: scroll down the feed so older pages load, and the rings appear)
Steps:
1. Seed the demo data. Alex follows maya, sam and jules, who all posted photos or short text in the last 48 hours.
2. As alex, create 20 or more posts (QA created 30 `#qafill` text posts).
3. Log in as alex and open Home (`/`). Look at the moments row.
4. Scroll to the bottom of the Following feed, then back to the top.

Expected: a ring for each person you follow who posted a photo or short text in the last 48 hours (CHECKLIST Phase 9). Clicking a ring opens the full-screen viewer (QA.md L-02).
Actual: at step 3 the row shows only `Your moments, new`, so there are no rings to click. After step 4 it shows `Your moments, new`, `maya's moments, new`, `sam's moments, new` and `jules's moments, new`. The row is built only from the Following posts loaded so far (`frontend/src/pages/Home.tsx:77` passes `following.posts` to `<Moments>`). The first page holds 20 posts, so anyone whose posts sit on a later page has no ring until you scroll. Earlier in the run, before the filler posts existed, the same account showed rings for maya, leo, sam and jules.
Evidence: Playwright result `{"initial":["Your moments, new"],"afterScroll":["Your moments, new","maya's moments, new","sam's moments, new","jules's moments, new"]}`. Screenshots: `docs/qa-evidence/L02-bug-initial.png` and `docs/qa-evidence/L02-bug-afterScroll.png`.
The viewer itself passed every check once rings were visible: progress bar, auto-advance every ~5 s across users (maya → sam → sam → jules at 0/5/10/15 s), ArrowRight/ArrowLeft, tapping Next, Escape closes, and rings lose ", new" (turn grey) and stay that way after reload.

### C-02: Post page shows no comment count, so the count can't "go up by one on the post page"
Severity: **Low** (the comment is posted and the feed count updates; only the count display on the post page is missing)
Steps:
1. As alex, open `/post/10` (maya's sunset post, which has 3 comments).
2. Reply `Nice #qa`.
3. Look for a comment count on the post page, then go back to the feed.

Expected: the reply appears at the bottom, and the count goes up by one on the post page **and** in the feed (QA.md C-02; CHECKLIST Phase 4 says "The comment count updates on the post page and in every feed").
Actual: the reply appears last, after the three seeded comments (text positions 131 < 173 < 238 < 303). The feed changes from "View all 3 comments" to "View all 4 comments" after going back. The post page shows "5 likes" and a timestamp but **no comment count anywhere**: a regex search of the page for `\d+ (comments?|replies|reply)` found nothing, and the comment icon is a plain link with no number. So the post-page half of the requirement can't be met.
Evidence: screenshot `docs/qa-evidence/C02.png`. Playwright: `postPage.commentWord: null`, `feedBefore: "View all 3 comments"`, `feedAfterBack: "View all 4 comments"`.

### X-01 (checklist item, no QA.md case): access token is accepted for about 20 minutes, not 15
Severity: **Low**. This is a security setting, but the deviation is ASP.NET's default 5-minute clock skew and the token is otherwise validated correctly. Its effect is that a stolen access token stays usable for 5 minutes longer than the checklist states.
Steps:
1. `POST /api/auth/login` as alex and decode the `exp` claim of `accessToken`.
2. Call `GET /api/post` with that token a minute or two after `exp`.

Expected: CHECKLIST Phase 1 says the "access token lasts 15 minutes", so the call should return 401 after `exp`.
Actual: the token's `exp` was 22:35:35 UTC. At 22:37:25 the call returned **200**. In the A-06 browser run, the server first rejected the token (and the client refreshed) at 22:39:02, about 20 minutes after login. No `ClockSkew` is set on the JWT validation, so the default 5 minutes applies.
Evidence: script output `alex.tok ... exp 2026-11-29 22:35:35 now 2026-11-29 22:37:25` → `GET /api/post with that token now: 200`. A-06 log: `22:39:02.791Z RESP 200 POST /api/auth/refresh` after login at `22:19:03`.

## Blocked
- **P-03**: The server only checks the declared content type and extension (a `text/plain` `.txt` upload is rejected with 400 "Only JPEG, PNG, GIF and WebP images are allowed"). A file renamed `.png` passes that check, and rejecting it then depends on Cloudinary decoding the image (`PostController.cs` comment: "Cloudinary decodes the file as an image and rejects anything that isn't one"). This environment has no Cloudinary keys, and the sandbox proxy blocks Cloudinary (server log: `The proxy tunnel request ... failed with status code '403'`). The renamed file and a real JPEG both get the same generic 500, and the composer shows "Couldn't publish your post. Please try again." So whether a disguised file gets a clear rejection message couldn't be observed. Note that the composer accepts the renamed file without complaint (preview shown, Post enabled).
- **D-01**: No access to the live site, or to Firefox/Safari, from this environment.
- **D-02**: No Google sign-in keys here, and no access to the live site.
- **D-03**: Live-site check. Google Fonts may not load in the sandbox (`ssl.gstatic.com` was refused by the proxy during the run).
- **D-04**: No access to Render logs.

## All results
| ID | Result | Evidence |
|---|---|---|
| A-01 | Pass | `ab` → "Username must be at least 3 characters" under Username. `has space` → "Username may only contain letters, numbers, '_' and '.'" under Username (screenshot). 5-char password → "Password must be at least 8 characters" under Password. URL stayed `/register`. DB `Users` table had no rows for qa1/qa2/qa3. |
| A-02 | Pass | First registration went to `/login`. The second, with the same email, stayed on `/register` showing "Username or Email is already in use." |
| A-03 | Pass | "Invalid username or password" shown. URL `/login`. A `window.__marker` set before submit survived, and 0 document requests were made (no reload). Email field kept its value. |
| A-04 | Pass | After login `localStorage = {}` and `sessionStorage = {}`. Cookies: `refreshToken` with httpOnly=true, SameSite=None (plus Google's `g_state`). |
| A-05 | Pass | After reload, still on `/` with the Following feed visible (screenshot). |
| A-06 | Pass | At 16 min, the like on post 3 → `POST /api/like/3` 200, button changed to "Unlike". At ~20 min, a background poll got a 401 and `POST /api/auth/refresh` returned 200 silently. At 21.5 min, the like toggle → `DELETE /api/like/3` 200. Never logged out. See X-01 about the 20-minute lifetime. |
| A-07 | Pass | Logout → `/login`. Back → `/login`. `/notifications` → redirected to `/login`. |
| A-08 | Pass | `GET /api/post` without a token → 401. |
| A-09 | Pass | `POST /hubs/chat/negotiate` → 401. SignalR client: "Failed to complete negotiation with the server: Error: Unauthorized: Status code '401'". |
| A-10 | Pass | As alex, invoking `JoinPersonalGroup('2')` → "HubException: Method does not exist." (`JoinGroup` and `AddToGroup` gave the same). Leo then messaged maya: maya received 1 message, alex received 0. |
| A-11 | Pass | With Postgres stopped: `HTTP/1.1 500`, `Content-Type: application/json`, `Access-Control-Allow-Origin: http://localhost:5173`, body `{"error":"Something went wrong on the server. Please try again."}`. Server log: `"Level":"Error","MessageTemplate":"Unhandled exception on {Method} {Path}"` with an Npgsql exception. |
| P-01 | Pass | Post appeared first in the feed. Links: `#qa` → `/tag/qa`, `@maya` → `/u/maya`, and `example.com/page` → `https://example.com/page` with `target=_blank` and `rel="noopener noreferrer nofollow ugc"`. The trailing `.` is outside the link. |
| P-02 | Pass | Post button disabled when empty and when only spaces. API with `""` and with `"   "` → 400 "A post needs text or an image". |
| P-03 | Blocked | See Blocked. |
| P-04 | Pass | Choosing a 6.02 MB (5.74 MiB) PNG → toast "Images must be 5 MB or smaller", no preview. API upload → 400 "Request body too large. The max request body size is 5308416 bytes." (The success case can't be tested without Cloudinary.) |
| P-05 | Pass | 2,001 characters: Post disabled, counter shows `-1` (`aria-label="-1 characters left"`). API with 2,001 → 400 "Post is too long (max 2000 characters)". 2,000 → 200. |
| P-06 | Pass | Edited alex's photo post. New text shown in the feed, on `/post/6`, the profile list and `/tag/plants`. Image `plants.jpg` unchanged before and after. |
| P-07 | Pass | maya `PATCH /api/post/1` → 403. `DELETE` → 403. Post content unchanged. |
| P-08 | Pass | Confirm dialog "Delete this post? This can't be undone." After accepting, the post was gone from the feed (also after reload), the profile and `/tag/qadelete` ("No posts with #qadelete yet"). |
| P-09 | Pass | Post 4: "Be the first to like this" → 100 ms after click "1 like" with label Unlike → still "1 like" after reload. Unlike → "Be the first to like this", same after reload. |
| P-10 | Pass | Double-clicking the beach photo in the feed: Like → Unlike, "1 like", heart animation visible over the photo (screenshot), no dialog opened, URL unchanged. |
| P-11 | Pass | Single click → 1 `role=dialog`. Escape → 0. URL still `/`. |
| P-12 | Pass | Desktop (`navigator.share` undefined): toast "Link copied". Clipboard holds `http://localhost:5173/post/7`. |
| P-13 | Pass | Rendered as text `<img src=x onerror=alert(1)>`. 0 `img[src=x]` elements, 0 dialogs. |
| F-01 | Pass | Following showed 40 posts, all by alex/maya/leo/sam/jules. No nina or omar posts. |
| F-02 | Pass | Discover showed 42 posts including nina's "Shipping a little side project". |
| F-03 | Pass | With 30 extra posts: scrolling loaded `?beforeId=25` then `?beforeId=1`, giving 40 articles, 40 unique, ending "You're all caught up ✨". API walk: Following pages 20/20/0 (40 unique, newest first), Discover 20/20/2 (42 unique = 42 posts in DB, no gaps). |
| F-04 | Pass | New account `qa_new`: "Your feed is empty — Follow people to see their photos and posts here." with "Find people" and "Browse Discover". |
| F-05 | Pass | `GET /api/post`: every item has `commentsCount`, and `comments` is `[]` even when `commentsCount` is 3 (post 10), 2 (post 6) or 1 (posts 8 and 1). |
| C-01 | Pass | "View all 3 comments" → `/post/10`. Full timestamp "10:17 PM, Nov 29, 2026". Comments in ascending `datetime` order (22:17:32.09 < .12 < .13). |
| C-02 | **Fail** | See Failures (no comment count on the post page). |
| C-03 | Pass | Reply box has `maxlength=200`; typing 201 characters leaves 200. API with 201 → 400 "Comment is too long (max 200 characters)". Empty → 400 "Comment can't be empty". |
| C-04 | Pass | Deleted own "Nice #qa" from the comment's menu. Gone from the page and after reload. Feed back to "View all 3 comments". |
| C-05 | Pass | `/post/999999` shows "This post doesn't exist", but only after about 7.5 s of spinner (see Observations). |
| S-01 | Pass | Explore → People: omar's button changed to "Requested" (screenshot). DB row `1→6 pending`. |
| S-02 | Pass | Accepted nina: toast "Request accepted", nina gone from Requests (screenshot), alex's followers 3 → 4. |
| S-03 | Pass | Declined jules: toast "Request declined", jules gone. DB has no `7→1` follow row. |
| S-04 | Pass | leo's profile: "Following" → Unfollow → button "Follow". After refresh, the Following feed has no leo posts. |
| S-05 | Pass | omar's profile (omar follows alex) shows the "Follows you" badge. |
| S-06 | Pass | Clicking "sam" in Requests → `/user/4` (sam's profile). |
| N-01 | Pass | After maya liked and commented on alex's post 12: "maya liked your post" (heart icon) and "maya commented on your post" (message icon), each with maya's avatar ("M") and preview "Testing #qa with @maya https://example.com/page.". Photo posts show a thumbnail (`plants.jpg`). |
| N-02 | Pass | maya like → unlike → like on post 15: alex's unread count went up by exactly 3 for the whole sequence (like 12, comment 12, like 15), and the list has a single like row for post 15. |
| N-03 | Pass | Bell badge "4" before opening (3 unread + 1 pending request). New items highlighted (`bg-primary-soft`). After opening, the badge shows "1" (the pending request) and the API unread count is 0. |
| N-04 | Pass | After reload, 16 items still listed, none highlighted, newest maya items on top. |
| N-05 | Pass | Comment notification → `/post/12`. Like notification → `/post/15`. Accepted-request notification → `/user/7`. |
| H-01 | Pass | `/tag/weekend` and `/tag/WEEKEND` show the same 3 posts in the same order, newest first (API ids `[8, 7, 2]` for both). |
| H-02 | Pass | `/tag/cat` → "No posts with #cat yet". API `/post/tag/cat` → `[]`, `/post/tag/cats` → `[45]`. |
| H-03 | Pass | API → 400 "Invalid hashtag". The page eventually shows "That doesn't look like a valid hashtag.", after ~7 s of skeleton loaders (4 API calls at 0.2/1.2/3.2/7.2 s). No crash. |
| H-04 | Pass | Explore → Hashtags and the Home sidebar both rank `#weekend` (3 posts, 2 people), `#photography` (2/2), `#qafill` (30/1), `#cats`, `#qa`, `#sunset`, `#coffee`, `#hiking`, … This matches a SQL ranking over the posts table (people desc, posts desc, last use desc). |
| H-05 | Pass | Clicking `@maya` in sam's post → `/user/2` (maya's profile). |
| H-06 | Pass | `/u/nobody_here` → "No one goes by @nobody_here". |
| H-07 | Pass | Typing `#coffee` offers "Posts with #coffee"; choosing it opens `/tag/coffee`. |
| H-08 | Pass | Typing `jul` lists "jules — Beach person. Sunscreen evangelist."; clicking it opens `/user/7`. |
| H-09 | Pass | Explore → Posts: after scrolling, 43 tiles covering every post (all authors). The 6 photo posts show images, text posts are colored tiles (screenshot), and clicking a tile opened `/post/45`. |
| R-01 | Pass | "35 posts, 3 followers, 3 following" matches the DB (35/3/3). Bio `#design` link → `/tag/design`. "Joined November 2026". |
| R-02 | Pass | 301-character bio: Save disabled, counter "301/300" in red (`text-critical`, rgb(229, 72, 77)). |
| R-03 | Pass | Saved a new bio: toast "Profile updated". New bio shown, also after reload. |
| R-04 | Pass | 35 tiles, all 298×298. Hovering the photo tile shows "3 2" (likes, comments); text tiles show "0 0". |
| R-05 | Pass | List tab: 35 full posts in exactly the grid's order. |
| R-06 | Pass | maya's profile → Message → `/messages` with maya's conversation open in the right pane (screenshot). |
| L-01 | Pass | Desktop: 264 px sidebar, center column and 320 px right column. Tablet 820: 88 px icon rail. Phone 390: bottom nav (y=779, h=65) plus a fixed 56 px "New post" button. `scrollWidth ≤ clientWidth` on `/`, `/explore`, `/notifications`, `/messages`, `/myprofile` and `/post/10` at all three widths. |
| L-02 | **Fail** | See Failures (rings missing until the feed is scrolled). The viewer itself works. |
| L-03 | Pass | Dark selected → `data-theme=dark`, `localStorage.theme=dark`, body rgb(13, 13, 18), kept after reload. Production build with app JS blocked: html/body already rgb(13, 13, 18) and `color-scheme: dark`, so no light flash. (The Vite dev server does flash; see Observations.) |
| L-04 | Pass | theme=System (no stored value): OS dark → `data-theme=dark`. Switching the OS to light updated live to light / rgb(255, 255, 255), and back to dark. |
| L-05 | Pass | Tabbed through 70 stops on Home; every stop except the composer textarea has a visible 2 px solid outline. When focused, the composer visibly expands (toolbar, divider) and shows the caret, but has no focus ring (see Observations). No unnamed buttons or links on `/`, `/explore`, `/notifications`, `/messages`, `/myprofile` or `/post/10`. The only control without an `aria-label`, the hidden file input, is named "Add a photo" by its `<label>`. |
| L-06 | Pass | With `reducedMotion: 'reduce'`, the like button's transition and animation durations are `1e-05s`. Moments still work: maya → sam → sam at 0 / 5.2 / 10.2 s. |
| L-07 | Pass | `/addfriends` → `/explore?tab=people` (People tab selected). `/followrequests` → `/notifications?tab=requests` (Requests tab selected). |
| L-08 | Pass | `/does-not-exist` → "Not found 404 — This page doesn't exist … Back to Home", inside the app layout (sidebar visible). |
| M-01 | Pass | alex → maya: alex saw the message in 57 ms. With the conversation open, maya received a second message live in 55 ms. With only the list open, maya's row changed live (no reload) from "… 1" to "Third message, list view 2" (unread 1 → 2). |
| M-02 | Pass | Send button disabled for empty and whitespace-only input. Pressing Enter sent 0 requests. |
| D-01 | Blocked | No live-site, Firefox or Safari access. |
| D-02 | Blocked | No Google keys or live-site access. |
| D-03 | Blocked | Live-site check; Google Fonts blocked in the sandbox. |
| D-04 | Blocked | No access to Render logs. |

## Checklist items checked outside the QA.md cases
These were tested because the checklist states them. All passed except X-01 above.
- **Backend registration rules:** `ab`, `has space`, `bad!` and a 31-character username → 400. 30 characters and `a.b_c9` → 200. Password of 7 characters → 400, 129 → 400, 128 → 200. Duplicate username, `ALEX` (different case) and `ALEX@demo.dev` → 400 "Username or Email is already in use."
- **Refresh token:** stored as a 64-hex SHA-256 in `RefreshTokens.TokenHash`, not the cookie value. Changed on each `/auth/refresh` (200). Reusing the old cookie → 401. After logout, the current cookie → 401. An expired row inserted for jules was deleted on her next login.
- **Social graph:** cancelling the request to omar returned the button to "Follow" and removed the `1→6` row. "Remove" on a follower removed the `5→1` row. `/followers` and `/following` are reachable from the profile counts.
- **Old notifications:** a row with no actor or post shows its stored text ("QA legacy: leo liked your post (old format)").
- **Hashtag pagination:** `/post/tag/qafill` gives 20 posts (44..25), then `?beforeId=25` gives 10 (24..15).

## Observations (not counted as failures)
- **404s retry for ~7 s before the error shows** (C-05, H-03). The frontend retries a 404/400 three times (calls at ~0.2, 1.2, 3.2 and 7.2 s), so a missing post or invalid tag shows a spinner or skeleton for about 7.5 s. The requirements are met, but it feels slow.
- **Dev-server theme flash:** under `npm run dev`, the background is transparent (white) until Vite injects CSS through JS. The production build doesn't flash.
- **Composer textarea has no focus ring** (`outline-none`, and its wrapper has no `focus-within` style). Focus is still visible through the expanding composer and the caret.
- **Upload validation depends on Cloudinary:** the server and composer accept a non-image renamed `.png`/`image/png` and rely on Cloudinary to reject it. If Cloudinary is unreachable, the user gets a generic 500 / "Couldn't publish your post".
- **Messages:** there is no unread badge on the Messages nav item. Also, a message that arrived while the recipient had the conversation open still counted as unread in the list afterwards (`Second live message 1`). The checklist only says "unread counts", which the conversation list does show.
- **Share on phones** wasn't exercised: headless desktop Chromium has no `navigator.share`, so only the desktop copy-link path was tested.
- **Notification avatars** show letter avatars, because the demo accounts have no profile photos (Cloudinary is unavailable for uploads).
- **Test-script note:** one QA script mistakenly removed omar as a follower (it clicked the wrong "Remove" button). That was my error, not the app's; the follow was restored through the API before the later tests.
