export interface AppNotification {
  id: number;
  type: "like" | "comment" | "follow_accepted" | string;
  message: string;
  isRead: boolean;
  createdAt: string;
  actor: { id: number; username: string; profilePic: string | null } | null;
  postId: number | null;
  postPreview: string | null;
  postImageUrl: string | null;
}
