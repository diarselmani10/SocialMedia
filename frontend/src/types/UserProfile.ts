export interface SearchUser {
  id: number;
  username: string;
  profilePic: string | null;
  bio: string | null;
}

export interface Friend {
  id: number;
  username: string;
  profilePic: string | null;
  bio: string | null;
  followsYou?: boolean;
  isPending?: boolean;
  /** Set after following a public account: following right away, no request. */
  followedNow?: boolean;
}

export interface UserProfile {
  id: number;
  username: string;
  profilePic: string | null;
  bio: string | null;
  createdAt: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  /** "pending" | "accepted" | null — your follow status towards this user. */
  isFollowing: string | null;
  followsYou: boolean;
  /** Private: only approved followers see posts. */
  isPrivate: boolean;
  blockedByYou: boolean;
  /** Whether you may see this person's posts. */
  canSeePosts: boolean;
}
