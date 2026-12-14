SocialMedia

This is a full-stack, real-time social media platform designed to connect users through an intuitive, modern interface. Built with a robust **ASP.NET Core** backend and a highly responsive **React** frontend, the platform features instant messaging, interactive feeds, dynamic notification systems, and secure user relationships.

---

## 🚀 Key Features

* **Secure Authentication:** Custom JWT-based authentication coupled with BCrypt password hashing.
* **Real-Time Interactions:** Powered by **SignalR** for instantaneous instant messaging, live typing indicators, and read receipts.
* **Robust Social Graph:** Public or private accounts (private posts are only for approved followers), instant follows or follow requests, and blocking.
* **Dynamic Feed & Engagement:** Personalized post feeds with support for text content, likes, nesting comments, and media.
* **Media Management:** Seamless image uploading and processing integrated directly with **Cloudinary**.
* **Notifications:** Likes, comments and accepted requests show who acted and link to the post; follow requests have their own tab.
* **Following & Discover Feeds:** A timeline of people you follow plus a Discover tab with everyone's posts, loaded with infinite scroll.
* **Hashtags, Mentions & Trending:** `#tags` and `@mentions` become links, hashtag pages list matching posts, and a Trending panel ranks the tags people are using.
* **Posts & Threads:** Single-post pages with reply threads, share links, an image viewer and double-tap to like.
* **Profiles:** Cover, bio with links, join date, follower counts, and Posts / Media tabs.
* **Responsive App Shell:** Left sidebar on desktop, icon rail on tablets, bottom tabs and a compose button on phones; light and dark themes.

---

## 🛠️ Tech Stack

### Backend
* **Framework:** ASP.NET Core (Web API)
* **Real-Time Communication:** SignalR
* **Database ORM:** Entity Framework Core (EF Core)
* **Database:** Supabase PostgreSQL
* **Logging:** Serilog
* **Containerization:** Docker

### Frontend
* **Library/Language:** React, TypeScript
* **Data Fetching & State Management:** TanStack Query (React Query)
* **Styling:** Tailwind CSS

---

## 🔐 Configuration

The backend won't start without a secret signing key for logins:

* **Production (Render):** set the `Jwt__Key` environment variable to a random value of at least 32 characters. Never use a value from this repository.
* **Local development:** `cd backend && dotnet user-secrets set "Jwt:Key" "<random 32+ characters>"`

Rate limits (login lockout, posting, messaging, sign-ups) have safe defaults and can be tuned with `RateLimits__*` environment variables, for example `RateLimits__PostsPerMinute=20`. See `backend/Security/RateLimitSettings.cs`.

---

## 🌐 Deployment & Infrastructure

* **Frontend Deployment:** Hosted on **Vercel** to provide an optimized, global CDN-driven delivery of static UI assets.
* **Backend Deployment:** Containerized with **Docker** and hosted on **Render**, ensuring uniform runtime environments and predictable deployments.
* **Data Tier:** Hosted on **Supabase (PostgreSQL)**, utilizing structured relational indexing to handle complex social operations efficiently.
