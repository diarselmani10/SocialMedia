import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Users } from "lucide-react";
import api from "../Api";
import Page, { Tabs } from "../components/Page";
import Avatar from "../components/Avatar";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/useAuth";

interface Person {
  id: number;
  username: string;
  profilePic: string | null;
}

/** Your followers / the people you follow, with remove / unfollow buttons. */
export default function Connections({
  kind,
}: {
  kind: "followers" | "following";
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();

  const { data: people = [], isLoading } = useQuery<Person[]>({
    queryKey: [kind],
    queryFn: async () => {
      const rows = (await api.get(`/follow/${kind}`)).data as Array<{
        followerId?: number;
        followingId?: number;
        username: string;
        profilePic: string | null;
      }>;
      return rows.map((r) => ({
        id: (kind === "followers" ? r.followerId : r.followingId)!,
        username: r.username,
        profilePic: r.profilePic,
      }));
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) =>
      kind === "followers"
        ? api.delete(`/follow/followers/${id}`)
        : api.delete(`/follow/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [kind] });
      queryClient.invalidateQueries({
        queryKey: ["user", Number(user?.userId)],
      });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["moments"] });
      toast(kind === "followers" ? "Follower removed" : "Unfollowed");
    },
    onError: () => toast("Something went wrong. Try again.", "error"),
  });

  return (
    <Page
      title={user?.username ?? "Connections"}
      subtitle={`@${user?.username ?? ""}`}
      back
      headerBelow={
        <Tabs
          tabs={[
            { id: "followers", label: "Followers" },
            { id: "following", label: "Following" },
          ]}
          active={kind}
          onChange={(id) => navigate(`/${id}`, { replace: true })}
        />
      }
    >
      {isLoading ? (
        <div className="space-y-3 p-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-lg bg-surface-soft"
            />
          ))}
        </div>
      ) : people.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary-soft text-primary-deep">
            <Users size={26} />
          </span>
          <h2 className="text-xl font-bold">
            {kind === "followers"
              ? "No followers yet"
              : "You're not following anyone yet"}
          </h2>
          <Link to="/explore?tab=people" className="btn-secondary mt-1">
            Find people
          </Link>
        </div>
      ) : (
        <ul>
          {people.map((p) => {
            const busy = remove.isPending && remove.variables === p.id;
            return (
              <li
                key={p.id}
                className="flex items-center gap-3 border-b border-hairline-soft px-4 py-3"
              >
                <Link
                  to={`/user/${p.id}`}
                  className="shrink-0"
                  aria-label={`${p.username}'s profile`}
                >
                  <Avatar src={p.profilePic} name={p.username} size={48} />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/user/${p.id}`}
                    className="block truncate font-bold text-ink-deep hover:underline"
                  >
                    {p.username}
                  </Link>
                  <p className="truncate text-sm text-stone">@{p.username}</p>
                </div>
                <button
                  onClick={() => remove.mutate(p.id)}
                  disabled={busy}
                  className="btn-ghost btn-compact hover:border-critical/40 hover:bg-critical-soft hover:text-critical"
                >
                  {busy ? "…" : kind === "followers" ? "Remove" : "Unfollow"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
