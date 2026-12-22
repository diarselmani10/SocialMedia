# QA plan

An independent check of the app against [CHECKLIST.md](CHECKLIST.md). Run it in a **new chat session** that didn't build the features, so the review isn't biased by how the code was written.

## The goal to give the QA session

Paste this as the first message of a fresh session:

> You are doing QA on this repository. Read `docs/CHECKLIST.md` (the requirements) and `docs/QA.md` (this test plan). Set up the app locally as described in QA.md, then run every test case in order. For each one, record Pass, Fail or Blocked, with evidence: a command's output, a screenshot, or the response you saw. Don't fix anything while testing. When you've finished, write the results to `docs/QA-REPORT.md` using the report format at the end of QA.md, listing every failure with steps to reproduce, expected vs. actual, and severity. Only after the report is written, ask me whether to fix the failures.

Rules for the QA session:

- Test the **requirements**, not the code. If the code does something the checklist doesn't ask for, note it but don't count it as a pass.
- Don't change application code during the run. Test scripts and test data are fine.
- "It should work" isn't evidence. Every Pass needs something observed.
- If a test can't run (missing tool, no network), mark it **Blocked** with the reason instead of guessing.

---

## 1. Setup

**Needs:** .NET 10 SDK, Node 22+, PostgreSQL 16+, Chromium (Playwright works well for browser tests).

```bash
createdb SocialMediaQA
```

Start the backend (it applies database migrations on startup):

```bash
cd backend
ConnectionStrings__DefaultConnection="Host=localhost;Port=5432;Database=SocialMediaQA;Username=postgres;Password=<your password>" \
Jwt__Key="any-local-test-key-at-least-32-characters-long" \
RateLimits__SignupsPerHourPerVisitor=500 \
RateLimits__LoginsPerMinute=500 \
Images__AllowedPrefixes__0=http://localhost:8099/ \
ASPNETCORE_URLS=http://localhost:5055 \
dotnet run --no-launch-profile
```

The `Images__` line lets the seed script use photos served from `IMG_BASE` (only images from your own Cloudinary account are allowed otherwise; use the same address as `IMG_BASE`). The two `RateLimits__` lines raise the sign-up and login limits, because the seed script and the tests create many accounts from one address. For the rate-limit cases (RL-01 to RL-05), restart the backend **without** them so the real limits apply. The backend refuses to start without a `Jwt__Key` of at least 32 characters.

Start the frontend in another terminal:

```bash
cd frontend && npm ci && VITE_API_URL=http://localhost:5055 npm run dev -- --port 5173
```

Load demo data (7 users, posts with hashtags and mentions, follows, likes, comments and a pending follow request):

```bash
node scripts/seed-demo.mjs
```

Every demo account uses the password `Demo-Pass-2026`: `alex@demo.dev` (the main test user; a **private** account, so others need approval to see his posts), `maya@demo.dev`, `leo@demo.dev`, `sam@demo.dev`, `nina@demo.dev`, `omar@demo.dev`, `jules@demo.dev`.

Photo uploads need Cloudinary keys. Without them, upload tests (P-03, P-04) can only check that bad files are rejected, so mark the success case **Blocked**. To get photo posts anyway, set `IMG_BASE` to any folder of `.jpg` files served over HTTP before seeding (see the top of the seed script).

**Automated tests first:**

```bash
dotnet test
```

```bash
cd frontend && npm run lint && npm run build
```

All must pass before manual testing starts. Record the output.

---

## 2. Test cases

Each case: **ID**, steps, expected result. Desktop is 1440×900 unless a case says otherwise; "phone" means 390×844.

### Accounts and security

| ID | Steps | Expected |
|---|---|---|
| A-01 | Register with username `ab`, then `has space`, then a 5-character password | Each attempt shows an error under the right field; nothing is created |
| A-02 | Register a new valid user, then register again with the same email | First succeeds and goes to Login; second shows "already in use" |
| A-03 | Log in with a wrong password | Error shown on the page; the page doesn't reload; still on `/login` |
| A-04 | Log in as alex, then open DevTools → Application → Local Storage | No access token stored anywhere |
| A-05 | Log in, reload the page (F5) | Still logged in |
| A-06 | Log in, wait 16 minutes so the 15-minute access token expires, then like a post | The token refreshes silently; the like works; no logout |
| A-07 | Log out, then press Back | Lands on login; protected pages redirect to `/login` |
| A-08 | Without logging in, call `GET /api/post` | 401 |
| A-09 | Connect to `/hubs/chat` with no token | Connection refused |
| A-10 | As alex, connect to the hub and try to invoke `JoinPersonalGroup` with maya's id | Method doesn't exist; alex receives nothing sent to maya |
| A-12 | Start the backend with no `Jwt__Key`, then with `Jwt__Key=PLACEHOLDER_JWT_KEY_X`, then with a 10-character key | Each time it refuses to start, saying why (not set / placeholder / too short) |
| A-11 | Make the backend fail (for example, stop Postgres) and call `POST /api/auth/login` from the frontend's origin | JSON 500 with `Access-Control-Allow-Origin` present; the error is in the server log |

### Rate limits

Run these with the backend restarted **without** the `RateLimits__` overrides from setup.

| ID | Steps | Expected |
|---|---|---|
| RL-01 | Log in as jules with a wrong password 6 times, then with the right one | The first 5 say "Invalid username or password"; after that, including the right password, the page says the account is locked for 15 minutes. Other accounts still log in |
| RL-02 | Post 11 times within a minute (same account) | The 11th shows "You're doing that too often. Try again in … seconds." Another account can still post |
| RL-03 | Send 31 messages within a minute | The 31st is refused with the same message |
| RL-04 | Register 11 accounts within an hour from one browser | The 11th is refused |
| RL-05 | Like and unlike the same post 31 times quickly (62 requests) | Refused after 60 requests; the like state stays correct after a reload |

### Posts

| ID | Steps | Expected |
|---|---|---|
| P-01 | Post text only: `Testing #qa with @maya https://example.com/page.` | Appears at the top of the feed; `#qa`, `@maya` and the link are links; the trailing `.` isn't part of the link |
| P-02 | Try to post with empty text and no photo | Post button disabled; API returns 400 if called directly |
| P-03 | Upload a `.txt` file renamed `.png` as a post photo | Rejected with a clear message |
| P-04 | Upload a 6 MB image | Rejected (the composer warns about the 5 MB limit) |
| P-05 | Paste 2,001 characters | Can't post; character counter shows the limit |
| P-06 | Edit your post's text | New text shows everywhere it appears; the photo is kept |
| P-07 | As maya, call `PATCH /api/post/{alex's post id}` | 403 |
| P-08 | Delete your post | Confirmation appears; the post disappears from feeds, profile and hashtag pages |
| P-09 | Like, then unlike, a post | Heart fills and empties; count goes up then down; correct after reload |
| P-10 | Double-click a photo | Post gets liked; heart animation plays; the full-screen viewer does **not** open |
| P-11 | Single-click a photo, then press Escape | Viewer opens, then closes; still on the feed |
| P-12 | Click share on desktop | "Link copied"; the clipboard holds `<site>/post/<id>` |
| P-13 | Create a post containing `<img src=x onerror=alert(1)>` | Shown as plain text; no alert, no image |

### Feeds

| ID | Steps | Expected |
|---|---|---|
| F-01 | As alex, check Following | Shows alex's posts and posts from people alex follows; no posts from nina (not followed) |
| F-02 | Switch to Discover | Includes nina's post |
| F-03 | Create 25+ posts, scroll to the bottom | More posts load automatically; no post appears twice; ends with "You're all caught up" |
| F-04 | New account with no follows opens Home | Empty state with "Find people" and "Browse Discover" |
| F-05 | Inspect `GET /api/post` response | Each post has `commentsCount`; `comments` is empty |

### Post pages and comments

| ID | Steps | Expected |
|---|---|---|
| C-01 | Click "View all N comments" on a post | Opens `/post/<id>`; comments oldest first |
| C-02 | Reply with `Nice #qa` | Appears at the bottom; count goes up by one on the post page **and** in the feed after going back |
| C-03 | Reply with 201 characters | Not allowed |
| C-04 | Delete your own comment | Removed; count goes down |
| C-05 | Open `/post/999999` | "This post doesn't exist" page, not a crash |

### Social graph

| ID | Steps | Expected |
|---|---|---|
| S-01 | As alex, follow omar from Explore → People | Button changes to "Requested" |
| S-02 | As nina's request (seeded), open Notifications → Requests and click Accept | "Request accepted"; nina disappears from Requests; alex's follower count goes up |
| S-03 | Decline a request | It disappears; no follow is created |
| S-04 | Unfollow someone from their profile | Button returns to "Follow"; their posts leave the Following feed after refresh |
| S-05 | Open the profile of someone who follows you | "Follows you" badge shown |
| S-06 | In Notifications → Requests, click a requester's name | Opens **their** profile (not someone else's) |
| S-07 | As nina (not approved by alex), open alex's profile, a link to one of his posts, and Discover | "This account is private" with no posts; the post link says it doesn't exist; none of alex's posts in Discover or hashtag pages |
| S-08 | As nina, follow jules (public) | Button changes straight to "Following"; jules gets "nina started following you" |
| S-09 | As alex, Edit profile → turn off "Private account" → Save | Waiting requests become followers; the lock icon disappears |
| S-10 | As alex, open nina's profile → "…" → Block, confirm | "You blocked @nina"; as nina: alex's profile shows "doesn't exist", messaging alex fails with "You can't message this person", alex is gone from search |
| S-11 | As alex, Unblock nina | Follow and Message buttons return; nina can message alex again |
| S-12 | `PATCH /api/user` with `profilePic` set to `https://example.com/x.gif`, and create a post with that as `imageUrl` | Both 400 ("links to other websites aren't allowed") |
| S-13 | Register with an email that already has an account | Same "You're signed up" screen as a new account; no second account is created |

### Notifications

| ID | Steps | Expected |
|---|---|---|
| N-01 | As maya, like and comment on alex's post; log in as alex | Two notifications, with maya's avatar, the right icon and a preview of the post |
| N-02 | As maya, like, unlike and like alex's post again | Only one like notification |
| N-03 | Open Notifications | Unread items highlighted; bell badge clears (except pending requests) |
| N-04 | Reload Notifications | Items still listed (read ones aren't hidden) |
| N-05 | Click a like or comment notification | Opens that post |

### Hashtags, mentions, Explore

| ID | Steps | Expected |
|---|---|---|
| H-01 | Open `/tag/weekend` and `/tag/WEEKEND` | Same posts, newest first |
| H-02 | Post `#cats`, then open `/tag/cat` | The `#cats` post is **not** listed |
| H-03 | Open `/tag/no%20spaces` | Error message, not a crash; API returns 400 |
| H-04 | Check Trending on Home / Explore → Hashtags | Most-used tags first; counts match the seeded data |
| H-05 | Click `@maya` in a post | Opens maya's profile |
| H-06 | Open `/u/nobody_here` | "No one goes by @nobody_here" |
| H-07 | Type `#coffee` in search, pick the suggestion | Opens `/tag/coffee` |
| H-08 | Type `jul` in search | jules appears; clicking opens their profile |
| H-09 | Explore → Posts | Mosaic of everyone's posts; text posts shown as colored tiles; tiles open the post |

### Profiles

| ID | Steps | Expected |
|---|---|---|
| R-01 | Open your profile | Counts are correct; bio links work; join date shown |
| R-02 | Edit profile: change bio to 301 characters | Save disabled; counter turns red |
| R-03 | Edit profile: change bio and save | "Profile updated"; new bio shown |
| R-04 | Grid tab | Every post is a square tile; hovering shows like and comment counts |
| R-05 | List tab | Full posts, same order as the grid |
| R-06 | Another user's profile: Message | Opens Messages with that conversation selected |

### Layout, theme, messages

| ID | Steps | Expected |
|---|---|---|
| L-01 | Desktop 1440 / tablet 820 / phone 390 | Full sidebar / icon rail / bottom tab bar with new-post button in the middle; no sideways scrolling |
| L-02 | Moments row: click a ring | Full-screen viewer with progress bars; advances on its own; arrow keys and taps move; Escape closes; ring turns grey once seen |
| L-03 | Account menu → Dark, then reload | Dark theme kept; no flash of light theme on load |
| L-04 | Set the computer to dark mode with theme = System | App follows the system |
| L-05 | Tab through Home with the keyboard only | Focus is always visible; every icon button has a name (check with a screen reader or the accessibility tree) |
| L-06 | Turn on "reduce motion" in the OS | Animations are effectively off; moments still work |
| L-07 | Open `/addfriends` and `/followrequests` | Redirect to Explore → People and Notifications → Requests |
| L-08 | Open `/does-not-exist` | 404 page inside the app |
| M-01 | As alex, start a chat with maya and send a message | Appears immediately; as maya (second browser), it arrives live with an unread count |
| M-02 | Send an empty message | Not sent |

### Password reset (Phase 10, once built)

Locally, emails aren't sent: each one, with its link, is written to the backend's log.

| ID | Steps | Expected |
|---|---|---|
| PR-01 | Login → "Forgot password?" → enter `maya@demo.dev`, then `nobody@x.dev` | Both show the same message; only maya's email appears in the log |
| PR-02 | Open maya's link, set a new password, then log in with the old and the new one | Old password refused; new one works |
| PR-03 | Open the same link again | "This link has expired or was already used" |
| PR-04 | Request two links, use the first | The first is refused (a newer one replaced it); the second works |
| PR-05 | Log in as maya in browser A; reset her password in browser B; then use browser A | Browser A is logged out on its next request |
| PR-06 | Request a reset 4 times in a row for one account | The 4th gets the normal reply but no email is logged |
| PR-07 | After a reset, check the reset page's address bar and the server log | No token in the address bar; no token in the log when running in Production mode |
| PR-08 | Sign up with `alex@demo.dev` | "You're signed up" as usual; the log shows an email to alex about the attempt |

### Production-only checks

Run against the live site after a deploy. Mark **Blocked** if there's no access.

| ID | Steps | Expected |
|---|---|---|
| D-01 | Log in on the live site in Firefox and Safari, then reload | Still logged in (the refresh cookie works through `/api`) |
| D-02 | Google sign-in on the live site | Works; failures show a message rather than a CORS error |
| D-03 | Check the page font | Headings and the logo use Bricolage Grotesque |
| D-04 | Render logs after deploy | `AddNotificationActorAndPost` migration applied, no startup errors |

---

## 3. Report format

Write `docs/QA-REPORT.md` like this:

```markdown
# QA report — <date>

Commit tested: <git commit hash>
Environment: <OS, browser, local or live>

## Summary
Passed: N · Failed: N · Blocked: N

## Automated tests
- dotnet test: <result>
- npm run lint / build: <result>

## Failures
### <ID>: <short title>
Severity: Critical (security, data loss) / High (feature broken) / Medium (works with a workaround) / Low (cosmetic)
Steps: <exact steps>
Expected: <from the table>
Actual: <what happened, with evidence>

## Blocked
- <ID>: <why>

## All results
| ID | Result | Evidence |
|---|---|---|
```
