import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Heart, MessageCircle, UserCheck, UserPlus } from "lucide-react";
import api from "../Api";
import Page, { Tabs } from "../components/Page";
import Avatar from "../components/Avatar";
import { useNavCounts } from "../hooks/useNavCounts";
import { useToast } from "../context/ToastContext";
import { fullDate, timeAgo } from "../utils/timeAgo";
import { optimizeCloudinaryUrl } from "../utils/cloudinary";
import type { AppNotification } from "../types/Notification";
import type { FollowRequest } from "../types/Follow";

const TYPE_STYLE: Record<
  string,
  { icon: typeof Heart; className: string; verb: string }
> = {
  like: {
    icon: Heart,
    className: "fill-current text-accent",
    verb: "liked your post",
  },
  comment: {
    icon: MessageCircle,
    className: "fill-primary/15 text-primary",
    verb: "commented on your post",
  },
  follow: {
    icon: UserPlus,
    className: "text-primary",
    verb: "started following you",
  },
  follow_accepted: {
    icon: UserCheck,
    className: "text-success",
    verb: "accepted your follow request",
  },
};

function NotificationRow({
  n,
  wasUnread,
}: {
  n: AppNotification;
  wasUnread: boolean;
}) {
  const navigate = useNavigate();
  const style = TYPE_STYLE[n.type] ?? {
    icon: Bell,
    className: "text-primary",
    verb: "",
  };
  const Icon = style.icon;
  const target = n.postId
    ? `/post/${n.postId}`
    : n.actor
      ? `/user/${n.actor.id}`
      : null;

  return (
    <li
      onClick={(e) => {
        if (!target || (e.target as HTMLElement).closest("a")) return;
        navigate(target);
      }}
      className={`flex gap-3 border-b border-hairline-soft px-4 py-3 transition-colors ${
        target ? "cursor-pointer hover:bg-surface-soft/60" : ""
      } ${wasUnread ? "bg-primary-soft/50" : ""}`}
    >
      <div className="flex w-10 shrink-0 justify-end pt-1">
        <Icon size={26} className={style.className} />
      </div>
      <div className="min-w-0 flex-1">
        {n.actor && (
          <Link to={`/user/${n.actor.id}`} className="inline-block">
            <Avatar
              src={n.actor.profilePic}
              name={n.actor.username}
              size={34}
            />
          </Link>
        )}
        <p className="mt-1.5 text-[15px] text-ink">
          {n.actor && style.verb ? (
            <>
              <Link
                to={`/user/${n.actor.id}`}
                className="font-bold text-ink-deep hover:underline"
              >
                {n.actor.username}
              </Link>{" "}
              {style.verb}
            </>
          ) : (
            n.message
          )}{" "}
          <time
            dateTime={n.createdAt}
            title={fullDate(n.createdAt)}
            className="text-stone"
          >
            {timeAgo(n.createdAt)}
          </time>
        </p>
        {n.postPreview && (
          <p className="mt-1 line-clamp-2 text-[15px] text-steel">
            {n.postPreview}
          </p>
        )}
      </div>
      {n.postImageUrl && (
        <img
          src={optimizeCloudinaryUrl(n.postImageUrl, 96, 96)}
          alt=""
          className="h-12 w-12 shrink-0 rounded-xl border border-hairline-soft object-cover"
          onError={(e) => e.currentTarget.classList.add("hidden")}
        />
      )}
    </li>
  );
}

function RequestsTab() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: requests = [], isLoading } = useQuery<FollowRequest[]>({
    queryKey: ["followRequests"],
    queryFn: async () => (await api.get("/follow/requests")).data,
  });

  const respond = useMutation({
    mutationFn: ({
      followerId,
      accept,
    }: {
      followerId: number;
      accept: boolean;
    }) =>
      accept
        ? api.patch(`/follow/${followerId}/accept`)
        : api.delete(`/follow/followers/${followerId}`),
    onSuccess: (_res, { accept }) => {
      queryClient.invalidateQueries({ queryKey: ["followRequests"] });
      queryClient.invalidateQueries({ queryKey: ["followers"] });
      queryClient.invalidateQueries({ queryKey: ["user"] });
      toast(accept ? "Request accepted" : "Request declined");
    },
    onError: () => toast("Something went wrong. Try again.", "error"),
  });

  if (isLoading)
    return (
      <div className="m-4 h-16 animate-pulse rounded-2xl bg-surface-soft" />
    );

  if (requests.length === 0)
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-deep">
          <UserPlus size={26} />
        </span>
        <h2 className="text-xl font-bold">No follow requests</h2>
        <p className="text-sm text-steel">
          When someone asks to follow you, it shows up here.
        </p>
      </div>
    );

  return (
    <ul>
      {requests.map((r) => {
        const busy =
          respond.isPending && respond.variables?.followerId === r.followerId;
        return (
          <li
            key={r.id}
            className="flex items-center gap-3 border-b border-hairline-soft px-4 py-3"
          >
            <Link to={`/user/${r.followerId}`} className="shrink-0">
              <Avatar src={r.profilePic} name={r.username} size={48} />
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                to={`/user/${r.followerId}`}
                className="block truncate font-bold text-ink-deep hover:underline"
              >
                {r.username}
              </Link>
              <p className="text-sm text-stone">wants to follow you</p>
            </div>
            <button
              onClick={() =>
                respond.mutate({ followerId: r.followerId, accept: true })
              }
              disabled={busy}
              className="btn-primary btn-compact"
            >
              Accept
            </button>
            <button
              onClick={() =>
                respond.mutate({ followerId: r.followerId, accept: false })
              }
              disabled={busy}
              className="btn-ghost btn-compact"
            >
              Decline
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function Notifications() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "requests" ? "requests" : "all";
  const queryClient = useQueryClient();
  const counts = useNavCounts();

  const {
    data: notifications = [],
    isLoading,
    isSuccess,
  } = useQuery<AppNotification[]>({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/notifications")).data,
  });

  // Opening the page marks everything read. The list isn't refetched, so new items
  // stay highlighted for this visit and look normal next time.
  const { mutate: markAllRead } = useMutation({
    mutationFn: () => api.patch("/notifications/read"),
    onSuccess: () => queryClient.setQueryData(["unreadNotifications"], 0),
  });
  const hasUnread = notifications.some((n) => !n.isRead);
  useEffect(() => {
    if (isSuccess && hasUnread) markAllRead();
  }, [isSuccess, hasUnread, markAllRead]);

  return (
    <Page
      title="Notifications"
      headerBelow={
        <Tabs
          tabs={[
            { id: "all", label: "All" },
            { id: "requests", label: "Requests", count: counts.requests },
          ]}
          active={tab}
          onChange={(id) =>
            setParams(id === "requests" ? { tab: "requests" } : {}, {
              replace: true,
            })
          }
        />
      }
    >
      {tab === "requests" ? (
        <RequestsTab />
      ) : isLoading ? (
        <div className="space-y-px">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse border-b border-hairline-soft bg-surface-soft/50"
            />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-deep">
            <Bell size={26} />
          </span>
          <h2 className="text-xl font-bold">Nothing to see here — yet</h2>
          <p className="max-w-xs text-sm text-steel">
            Likes, comments and accepted follow requests will show up here.
          </p>
        </div>
      ) : (
        <ul>
          {notifications.map((n) => (
            <NotificationRow key={n.id} n={n} wasUnread={!n.isRead} />
          ))}
        </ul>
      )}
    </Page>
  );
}
