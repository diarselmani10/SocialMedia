import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import { timeAgo } from "../utils/timeAgo";
import api from "../Api";

type Notification = {
  id: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

async function fetchNotifications(): Promise<Notification[]> {
  const response = await api.get("/notifications");
  return response.data;
}

export default function Notifications() {
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
  });

  const { mutate: markAllRead, isPending } = useMutation({
    mutationFn: () => api.patch("/notifications/read"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unreadNotifications"] }); // 👈 clears bell count too
    },
  });

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="page-title">Notifications</h1>
        {notifications.length > 0 && (
          <button
            onClick={() => markAllRead()}
            disabled={isPending}
            className="text-sm font-semibold text-primary-deep hover:underline disabled:opacity-50"
          >
            Mark all as read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <p className="card px-6 py-10 text-center text-steel">
          No notifications.
        </p>
      ) : (
        <ul className="space-y-3">
          {notifications.map((notification) => (
            <li
              key={notification.id}
              className={`rounded-2xl border p-4 transition-colors ${
                notification.isRead
                  ? "border-hairline-soft bg-surface text-steel"
                  : "border-primary/20 bg-primary-soft text-ink-deep"
              }`}
            >
              <p className="text-sm font-medium">{notification.message}</p>
              <p className="mt-1 text-xs text-stone">
                {timeAgo(notification.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
