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
}
