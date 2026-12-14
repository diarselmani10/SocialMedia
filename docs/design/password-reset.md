# Design: password reset and account emails

Status: **proposed**. Review it before building; the work items are Phase 10 in [CHECKLIST.md](../CHECKLIST.md).

## Why

- People who forget their password have no way back in today.
- Sign-up already hides whether an email has an account, but the real owner never hears about it. Emails complete that fix.

## What people will see

1. **"Forgot password?"** on the login page opens a short form asking for an email.
2. After submitting, the page always says: *"If an account uses that email, we've sent a link to reset the password. It expires in 30 minutes."* The same message appears whether or not the email exists.
3. The email contains a button to **reset the password**, linking to `/reset-password` on the website.
4. The reset page asks for a new password twice, using the same password rules as sign-up. After saving: *"Password changed. Log in with your new password."*
5. All of that person's sessions are logged out, and they get a second email: *"Your password was changed. If this wasn't you, reset it now."*
6. **Google accounts:** someone who signed up with Google and asks for a reset gets an email explaining that they sign in with Google, plus a link to set a password if they also want one.
7. **Sign-up with an existing email** (completes security item S-8): the owner gets an email: *"Someone tried to create an account with this email. If it was you, log in or reset your password."* The person signing up still sees the normal "You're signed up" screen.

## How it works

**Sending email.** Emails go through a small `IEmailSender` interface with two implementations:

| Implementation | When | What it does |
|---|---|---|
| `BrevoEmailSender` | Production | Sends through Brevo's API (`POST https://api.brevo.com/v3/smtp/email`, `api-key` header) |
| `LogEmailSender` | Local and testing | Writes the email and its link to the server log instead of sending |

Switching to another provider later means adding one class and changing settings; nothing else changes.

**Reset tokens.**

- A new table, `PasswordResetTokens`, holds: `Id`, `UserId`, `TokenHash`, `CreatedAt`, `ExpiresAt`, `UsedAt`.
- The emailed token is 32 random bytes. The database stores only its SHA-256 hash, the same approach as refresh tokens, so a database leak doesn't expose usable links.
- A link expires after **30 minutes** and works **once**. Asking for a new link cancels any older ones.

**API endpoints** (all under `/api/auth`, all rate-limited):

| Endpoint | Body | Reply |
|---|---|---|
| `POST forgot-password` | `{ email }` | Always `200` with the same message. Takes about the same time either way |
| `POST reset-password` | `{ token, newPassword }` | `200` on success; `400` "This link has expired or was already used" otherwise |

**After a successful reset:**

- The password hash is updated and the token is marked used.
- **All** of the user's refresh tokens are deleted, which logs them out everywhere.
- The account lock from wrong passwords is cleared.
- The "password changed" email is sent.

## Security decisions

- **Same reply for every email** on `forgot-password`, so it can't be used to find out who has an account.
- **Rate limits:** 5 reset requests an hour per visitor, and at most 3 reset emails an hour per account. That stops someone flooding a person's inbox.
- **Link hygiene:** the reset page removes the token from the address bar as soon as it reads it. The website's `Referrer-Policy` keeps the token from leaking to other sites. Tokens are never written to logs in Production.
- **Email links** use a configured public address (`App__PublicUrl`), never the request's Host header, so an attacker can't make emails point to their own site.
- **No passwords in emails.** Emails only contain a link.

## Settings (Render)

| Setting | Example | Notes |
|---|---|---|
| `Email__Provider` | `brevo` | `log` locally (the default) |
| `Brevo__ApiKey` | (secret) | From Brevo → SMTP & API → API keys. Never commit it |
| `Email__FromAddress` | `you@gmail.com` | Must be a **verified sender** in Brevo |
| `Email__FromName` | `SocialMedia` | |
| `App__PublicUrl` | `https://social-media-tau-eight.vercel.app` | Used to build links in emails |

**Your one-time Brevo setup:**

1. Create a free Brevo account (300 emails/day).
2. Under **Senders, domains & IPs**, add and verify the address the emails should come from.
3. Create an API key.
4. Add the five settings above in Render.

Without a domain of your own, some emails may land in spam. Adding a domain later improves delivery and needs no code change.

## Not included (later)

- Changing your password while logged in (Settings → Password).
- Confirming an email address at sign-up.
- Email notifications for likes, comments or messages.
