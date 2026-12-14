# Implementation checklist

A phase-by-phase list of what the app must do, so work can be built and checked one item at a time instead of in a single pass.

**How to use it**

- Work through one phase at a time, in order. Don't start the next phase until every item in the current one is checked.
- An item is done only when its **Done when** line has been verified (a test passes, or you saw it work in the browser). "The code is written" isn't done.
- After each phase, run the phase's checks (bottom of each section) and note anything that failed under **Open issues**.
- For new features, copy the template at the end and add a new phase.

Status: phases 1–9 are built. An independent QA run on 2026-11-29 ([QA-REPORT.md](QA-REPORT.md)) passed 67 of 74 cases, failed 2 and found 1 more issue; all three are fixed (see **QA history** below).

---

## Phase 1: Accounts and security

- [x] **Register** with username, email and password.
  Done when: usernames are 3–30 characters (letters, numbers, `_`, `.`), passwords are 8–128 characters, and duplicate email or username is rejected with a clear message. The same rules apply on the frontend and backend.
- [x] **Log in** with email and password; wrong details show an error on the page without reloading it.
- [x] **Google sign-in** creates or links an account, but only when Google says the email is verified.
- [x] **Sessions:** access token lasts exactly 15 minutes (no clock tolerance) and is kept in memory only, not in `localStorage`. The refresh token is an httpOnly cookie, stored hashed in the database, and replaced on every refresh. Expired refresh tokens are deleted when the user logs in.
  Done when: reloading the page keeps you logged in, and `localStorage` holds no token.
- [x] **Same-site cookie:** in production, API calls go through Vercel (`/api/*` is forwarded to Render), so Firefox and Safari don't block the refresh cookie.
- [x] **Log out** clears the session on the server and in the browser.
- [x] **Chat security:** the SignalR hub requires login, and each user is placed in their own group by the server, based on their token. A client can't join someone else's group.
- [x] **Errors:** crashes return a JSON 500 that still carries CORS headers, and the exception is logged.
- [x] **Signing key:** the server refuses to start if `Jwt:Key` is missing, the placeholder, or shorter than 32 characters. `appsettings.json` contains no key.
  Done when: starting without `Jwt__Key` fails with a message saying why.
- [x] **Password guessing:** after 5 wrong passwords an account is locked for 15 minutes, from any address. A visitor gets at most 20 login attempts a minute.
- [x] **Flooding:** per user, at most 10 posts/comments/uploads, 30 messages and 60 likes/follows a minute. Sign-ups: 10 an hour per visitor and 100 an hour in total. Refusals return 429 with a "Try again in …" message, which the app shows. Limits can be changed with `RateLimits__*` settings.
- [x] **Accounts:** sign-up with an email that already has an account gets the same reply as a new account; logins take the same time whether or not the email exists; common passwords and passwords containing the username or email are rejected.
- [x] **Images:** post images and profile photos must come from the app's own Cloudinary account (`Images__AllowedPrefixes__0` adds more for testing).
- [x] **Hardening:** refresh cookie is `SameSite=Lax`; API and website send security headers and the app can't be framed; the server name is hidden; following or messaging a missing user returns 404, messaging yourself 400; there's no "list every user" endpoint.

Phase checks: `dotnet test`; log in, reload, then check `localStorage` in DevTools.

## Phase 2: Posts

- [x] **Create a post** with text, a photo, or both (at least one is required). Text can be up to 2,000 characters.
- [x] **Upload limits:** only JPEG, PNG, GIF and WebP, 5 MB at most. The server checks the file's actual bytes, so a renamed non-image is rejected with a clear message.
- [x] **Edit** your own post (text only; an existing photo is kept). **Delete** your own post, after a confirmation.
- [x] **Only the owner** can edit or delete a post (the API returns 403 for anyone else).
- [x] **Like and unlike:** the count updates immediately and stays correct after a refresh.
- [x] **Double-click a photo** to like it, with a heart animation. A single click opens the full-screen viewer.
- [x] **Share** opens the phone's share sheet, or copies the post link on desktop.
- [x] **Rich text:** `#hashtags`, `@mentions` and `https://` links become links. Links open in a new tab with `rel="noopener noreferrer nofollow ugc"`. No HTML from posts is ever rendered.

Phase checks: create, edit and delete a post; try uploading a `.txt` file and a 6 MB image.

## Phase 3: Feeds

- [x] **Following feed:** your posts plus posts from people you follow (accepted follows only).
- [x] **Discover feed:** everyone's posts.
- [x] **Pagination:** 20 posts per page using `?beforeId=…`, newest first, with no duplicates or gaps. More posts load as you scroll.
- [x] **Feed lists** send comment counts, not every comment.
- [x] **Empty states** tell the user what to do next (find people, browse Discover).

Phase checks: with more than 20 posts, scroll to the bottom and confirm the next page loads with nothing repeated.

## Phase 4: Post pages and comments

- [x] **Post page** (`/post/:id`) shows the post, its full timestamp, like and comment counts, and all comments, oldest first.
- [x] **Reply** to a post (1–200 characters). The comment count updates on the post page and in every feed.
- [x] **Delete your own comment.**
- [x] **Missing post** shows "This post doesn't exist" right away (4xx answers aren't retried).

## Phase 5: Social graph

- [x] **Public and private accounts:** a switch in Edit profile. Private accounts' posts (profile, post pages, Discover, hashtags, likes, comments) are only visible to approved followers; trending counts only public posts. Accounts start public.
- [x] **Follow:** instant for a public account ("Following", and a "started following you" notification); a request for a private one ("Requested"). Going public approves waiting requests.
- [x] **Block:** from a profile's "…" menu. Removes follows both ways; neither person can message, follow or see the other's posts; the blocked person sees the blocker's profile as not existing; both disappear from each other's search and suggestions. Unblock from the profile.
- [x] **Accept or decline** requests from Notifications → Requests.
- [x] **Unfollow**, **cancel a request**, and **remove a follower** all work.
- [x] **"Follows you"** badge appears on profiles and in suggestions.
- [x] **Followers / Following** lists, reachable from your own profile.

## Phase 6: Notifications

- [x] **Likes, comments and accepted follow requests** create notifications that record who did it and which post it's about.
- [x] **Liking, unliking and liking again** doesn't send a second notification.
- [x] **The list** shows read and unread items (newest 50), with the person's avatar, an icon for the type, and a post preview or thumbnail.
- [x] **Opening the page** marks everything read; the bell badge shows unread notifications plus pending requests.
- [x] **Clicking a notification** opens the post (or the person's profile).
- [x] **Old notifications** from before this feature show their original text.

## Phase 7: Hashtags, mentions and Explore

- [x] **Hashtag page** (`/tag/:tag`): whole tag only (`#cat` doesn't match `#cats`), case-insensitive, paginated.
- [x] **Trending:** hashtags from the last 7 days ranked by people, then posts, then most recent use.
- [x] **Mentions:** `/u/:username` opens that person's profile, or shows "No one goes by @name".
- [x] **Search** finds people by name. Typing `#something` offers that hashtag's page.
- [x] **Explore** has three tabs: **Posts** (photo mosaic), **Hashtags**, and **People** (suggestions with Follow).

## Phase 8: Profiles

- [x] **Header:** avatar, post/follower/following counts, bio with links, join date.
- [x] **Buttons:** Edit profile (yours), or Follow / Following / Requested plus Message (others).
- [x] **Edit profile** dialog: change photo and bio (300 characters max).
- [x] **Grid tab:** every post as a square tile (photos, or text on the author's color); like and comment counts on hover.
- [x] **List tab:** full posts.

## Phase 9: Layout, look and messages

- [x] **Desktop:** left sidebar, center column, right column (search, suggestions, hashtags). **Tablet:** icon rail. **Phone:** bottom tab bar plus a floating "new post" button.
- [x] **Moments row:** rings for people you follow who posted a photo or short text in the last 48 hours, loaded from `GET /api/post/moments` so they don't depend on how far the feed is scrolled. Viewer with progress bars, auto-advance, tap and arrow-key navigation, and a "seen" state.
- [x] **Feed text posts** show as plain text; grids show them as tiles.
- [x] **Light, dark and system themes**, remembered per browser, with no flash on load.
- [x] **Blue brand color** with a blue speech-bubble logo; coral only for likes and badges.
- [x] **Messages:** start a chat with someone you follow; messages arrive live through SignalR; unread counts.
- [x] **Old links still work:** `/addfriends` and `/followrequests` redirect.
- [x] **Accessibility basics:** visible keyboard focus, labelled icon buttons, reduced motion respected.

---

## Phase 10: Password reset and account emails

Design: [design/password-reset.md](design/password-reset.md). **Not built yet.**

- [ ] **Email sending:** `IEmailSender` with Brevo (production) and a log-only sender (local, the default).
  Done when: with `Email__Provider=log`, a reset email and its link appear in the server log; with `brevo` and a valid key, a real email arrives.
- [ ] **Reset tokens:** `PasswordResetTokens` table; only the SHA-256 hash is stored; 30-minute expiry; single use; a new request cancels older links.
  Done when: tests show an expired, used or replaced token is refused.
- [ ] **Forgot password:** "Forgot password?" on the login page; `POST /api/auth/forgot-password` always gives the same reply and takes about the same time.
  Done when: a registered and an unknown email get identical replies, and only the registered one gets an email.
- [ ] **Reset page:** `/reset-password` with new password and confirmation, the sign-up password rules, and the token removed from the address bar.
  Done when: a valid link changes the password and the new one logs in; the old one doesn't.
- [ ] **After a reset:** all sessions are logged out, the account lock is cleared, and a "your password was changed" email is sent.
  Done when: a refresh token from before the reset is refused.
- [ ] **Google accounts:** a reset request explains that they sign in with Google and offers to set a password.
- [ ] **Sign-up notice:** sign-up with an existing email emails the owner; the person signing up still sees "You're signed up".
- [ ] **Rate limits:** 5 reset requests an hour per visitor; 3 reset emails an hour per account.
  Done when: the 4th request for one account sends no email but still gets the normal reply.
- [ ] **Link safety:** links use `App__PublicUrl`, not the request's Host header; tokens never appear in Production logs.
- [ ] **Tests:** unit tests for tokens, expiry, single use, same reply, logout everywhere and rate limits. QA cases PR-01 to PR-08 pass.

Phase checks: `dotnet test`; locally, request a reset, copy the link from the server log, and complete it in the browser.

## Open issues

Known gaps; not bugs in what's listed above.

- [ ] No reposts or quote posts.
- [ ] No bookmarks.
- [ ] No link previews.
- [ ] Feeds don't update live; new posts appear after a refresh.
- [ ] Display font (Bricolage Grotesque) hasn't been checked on the live site.
- [ ] Sign-up hides whether an email is registered, but a complete fix needs an email service (to tell the owner "someone tried to sign up with your address" and to offer password resets).
- [ ] Messages has no unread badge in the navigation.
- [ ] A message that arrives while its conversation is open still counts as unread in the list afterwards.
- [ ] Upload success, Google sign-in and live-site checks (QA cases D-01 to D-04) haven't been run; they need Cloudinary keys and live access.

## QA history

| Date | Commit tested | Result | Follow-up |
|---|---|---|---|
| 2026-12-14 | security test on `815b83c` | 1 critical (if misconfigured), 1 high, 4 medium, 6 low | All fixed except the email-service part of sign-up privacy; private accounts and blocking added. |
| 2026-11-29 | `e41ac39` | 67 pass, 2 fail, 5 blocked, plus 1 extra finding | Fixed: L-02 (moments missing friends), C-02 (no comment count on post page), X-01 (tokens valid ~20 min). Also fixed from observations: 7-second wait on "not found" pages, missing focus ring on the post box, upload type check relying on Cloudinary. |

## Template for new work

```markdown
## Phase N: <feature name>

- [ ] **<Item>.** Done when: <something you can observe or test>.
- [ ] **<Item>.** Done when: <...>.
- [ ] **Tests:** <which tests were added and pass>.

Phase checks: <commands to run and things to click through>.
```
