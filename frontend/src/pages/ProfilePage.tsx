import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  Camera,
  ImageOff,
  Loader2,
  Mail,
  UserPlus,
} from "lucide-react";
import api from "../Api";
import Page, { Tabs } from "../components/Page";
import PostCard from "../components/PostCard";
import FeedEnd from "../components/FeedEnd";
import PostSkeleton from "../components/PostSkeleton";
import Avatar from "../components/Avatar";
import { gradientFor } from "../utils/gradient";
import RichText from "../components/RichText";
import Modal from "../components/Modal";
import { useAuth } from "../context/useAuth";
import { useToast } from "../context/ToastContext";
import { usePostList } from "../hooks/usePostList";
import { fetchUserProfile } from "../hooks/useCurrentUser";
import { monthYear } from "../utils/timeAgo";
import { optimizeCloudinaryUrl } from "../utils/cloudinary";
import type { UserProfile } from "../types/UserProfile";

const TABS = [
  { id: "posts", label: "Posts" },
  { id: "media", label: "Media" },
];

function EditProfileModal({
  profile,
  open,
  onClose,
}: {
  profile: UserProfile;
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [bio, setBio] = useState(profile.bio ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const save = useMutation({
    mutationFn: async () => {
      let profilePic = profile.profilePic;
      if (file) {
        const form = new FormData();
        form.append("file", file);
        profilePic = (await api.post("/post/upload", form)).data.url;
      }
      return (await api.patch("/user", { bio: bio.trim(), profilePic })).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", profile.id] });
      // Avatars are embedded in posts; refresh lists so the new photo shows everywhere.
      queryClient.invalidateQueries({ queryKey: ["userPosts", profile.id] });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      toast("Profile updated");
      onClose();
    },
    onError: () => toast("Couldn't save your profile", "error"),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit profile"
      action={
        <button
          onClick={() => save.mutate()}
          disabled={save.isPending || bio.length > 300}
          className="btn-primary btn-compact bg-ink-deep text-canvas shadow-none hover:bg-charcoal dark:text-canvas"
        >
          {save.isPending ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            "Save"
          )}
        </button>
      }
    >
      <div
        className={`h-28 bg-gradient-to-br ${gradientFor(profile.username)}`}
      />
      <div className="px-4 pb-6">
        <label className="relative -mt-12 inline-block cursor-pointer rounded-full ring-4 ring-surface">
          {preview ? (
            <img
              src={preview}
              alt=""
              className="h-24 w-24 rounded-full object-cover"
            />
          ) : (
            <Avatar
              src={profile.profilePic}
              name={profile.username}
              size={96}
            />
          )}
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/35 text-white transition hover:bg-black/50">
            <Camera size={24} />
          </span>
          <span className="sr-only">Change profile photo</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setPreview(f ? URL.createObjectURL(f) : null);
            }}
          />
        </label>

        <label htmlFor="bio" className="label mt-5">
          Bio
        </label>
        <textarea
          id="bio"
          rows={4}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Tell people a little about yourself"
          className="input h-auto resize-none py-3"
        />
        <p
          className={`mt-1 text-right text-xs ${bio.length > 300 ? "text-critical" : "text-stone"}`}
        >
          {bio.length}/300
        </p>
      </div>
    </Modal>
  );
}

export default function ProfilePage({ own = false }: { own?: boolean }) {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const myId = Number(user?.userId);
  const id = own ? myId : Number(params.id);
  const isOwner = id === myId;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useSearchParams();
  const tab = search.get("tab") === "media" ? "media" : "posts";
  const [editing, setEditing] = useState(false);

  const {
    data: profile,
    isLoading,
    isError,
  } = useQuery<UserProfile>({
    queryKey: ["user", id],
    queryFn: () => fetchUserProfile(id),
    enabled: Number.isFinite(id) && id > 0,
  });

  const posts = usePostList(
    ["userPosts", id],
    `/post/user/${id}`,
    !!profile && tab === "posts",
  );
  const media = usePostList(
    ["userPosts", id, "media"],
    `/post/user/${id}`,
    !!profile && tab === "media",
    {
      media: true,
    },
  );

  const follow = useMutation({
    mutationFn: () =>
      profile?.isFollowing
        ? api.delete(`/follow/${id}`)
        : api.post(`/follow/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", id] });
      queryClient.invalidateQueries({ queryKey: ["availableFriends"] });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: () => toast("Something went wrong. Try again.", "error"),
  });

  const message = useMutation({
    mutationFn: async () =>
      (await api.post(`/conversations/${id}`)).data.conversationId as number,
    onSuccess: (conversationId) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      navigate("/messages", { state: { conversationId } });
    },
  });

  if (isLoading)
    return (
      <Page title="Profile" back={!own}>
        <div className="flex justify-center py-16">
          <Loader2 size={26} className="animate-spin text-primary" />
        </div>
      </Page>
    );

  if (isError || !profile)
    return (
      <Page title="Profile" back>
        <div className="px-6 py-16 text-center">
          <h2 className="text-xl font-bold">This account doesn't exist</h2>
          <p className="mt-2 text-steel">Try searching for someone else.</p>
        </div>
      </Page>
    );

  const followLabel =
    profile.isFollowing === "accepted"
      ? "Following"
      : profile.isFollowing === "pending"
        ? "Requested"
        : "Follow";
  const active = tab === "posts" ? posts : media;

  return (
    <Page
      title={profile.username}
      subtitle={`${profile.postsCount} ${profile.postsCount === 1 ? "post" : "posts"}`}
      back={!own}
    >
      {/* Cover + avatar */}
      <div
        className={`h-32 bg-gradient-to-br sm:h-44 ${gradientFor(profile.username)}`}
      />
      <div className="px-4">
        <div className="flex items-start justify-between">
          <div className="-mt-14 rounded-full ring-4 ring-surface">
            <Avatar
              src={profile.profilePic}
              name={profile.username}
              size={112}
            />
          </div>
          <div className="flex gap-2 pt-3">
            {isOwner ? (
              <button
                onClick={() => setEditing(true)}
                className="btn-ghost btn-compact h-9"
              >
                Edit profile
              </button>
            ) : (
              <>
                <button
                  onClick={() => message.mutate()}
                  disabled={message.isPending}
                  className="icon-btn border border-hairline"
                  aria-label={`Message ${profile.username}`}
                  title="Message"
                >
                  <Mail size={18} />
                </button>
                <button
                  onClick={() => follow.mutate()}
                  disabled={follow.isPending}
                  className={`group btn-compact h-9 ${profile.isFollowing ? "btn-ghost hover:border-critical/40 hover:bg-critical-soft hover:text-critical" : "btn-primary bg-ink-deep text-canvas shadow-none hover:bg-charcoal dark:text-canvas"}`}
                >
                  {!profile.isFollowing && <UserPlus size={16} />}
                  {profile.isFollowing ? (
                    <>
                      <span className="group-hover:hidden">{followLabel}</span>
                      <span className="hidden group-hover:inline">
                        {profile.isFollowing === "pending"
                          ? "Cancel"
                          : "Unfollow"}
                      </span>
                    </>
                  ) : (
                    followLabel
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        <h2 className="mt-3 text-2xl font-extrabold leading-tight">
          {profile.username}
        </h2>
        <p className="flex items-center gap-2 text-[15px] text-stone">
          @{profile.username}
          {profile.followsYou && !isOwner && (
            <span className="rounded-md bg-surface-soft px-1.5 py-0.5 text-xs font-semibold text-steel">
              Follows you
            </span>
          )}
        </p>
        {profile.bio && (
          <RichText text={profile.bio} className="mt-3 text-[15px] text-ink" />
        )}
        <p className="mt-3 flex items-center gap-1.5 text-[15px] text-stone">
          <CalendarDays size={17} /> Joined {monthYear(profile.createdAt)}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-steel">
          {isOwner ? (
            <>
              <Link to="/following" className="hover:underline">
                <strong className="text-ink-deep">
                  {profile.followingCount}
                </strong>{" "}
                Following
              </Link>
              <Link to="/followers" className="hover:underline">
                <strong className="text-ink-deep">
                  {profile.followersCount}
                </strong>{" "}
                Followers
              </Link>
            </>
          ) : (
            <>
              <span>
                <strong className="text-ink-deep">
                  {profile.followingCount}
                </strong>{" "}
                Following
              </span>
              <span>
                <strong className="text-ink-deep">
                  {profile.followersCount}
                </strong>{" "}
                Followers
              </span>
            </>
          )}
        </p>
      </div>

      <div className="mt-3 border-b border-hairline-soft">
        <Tabs
          tabs={TABS}
          active={tab}
          onChange={(t) =>
            setSearch(t === "media" ? { tab: "media" } : {}, { replace: true })
          }
        />
      </div>

      {active.isLoading ? (
        <PostSkeleton count={3} />
      ) : tab === "media" ? (
        media.posts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center text-steel">
            <ImageOff size={28} />
            <p>No photos yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-0.5">
            {media.posts.map((p) => (
              <Link
                key={p.id}
                to={`/post/${p.id}`}
                className="group relative aspect-square overflow-hidden bg-surface-soft"
              >
                <img
                  src={optimizeCloudinaryUrl(p.imageUrl!, 400, 400)}
                  alt={
                    p.content
                      ? p.content.slice(0, 80)
                      : `Photo by ${p.username}`
                  }
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </Link>
            ))}
          </div>
        )
      ) : posts.posts.length === 0 ? (
        <p className="px-6 py-14 text-center text-steel">
          {isOwner
            ? "You haven't posted yet. Share something!"
            : `@${profile.username} hasn't posted yet.`}
        </p>
      ) : (
        posts.posts.map((p) => (
          <PostCard key={p.id} post={p} currentUserId={user?.userId} />
        ))
      )}

      <FeedEnd
        hasNextPage={!!active.hasNextPage}
        isFetchingNextPage={active.isFetchingNextPage}
        fetchNextPage={() => active.fetchNextPage()}
        isEmpty={active.posts.length === 0}
      />

      {isOwner && editing && (
        <EditProfileModal
          profile={profile}
          open={editing}
          onClose={() => setEditing(false)}
        />
      )}
    </Page>
  );
}
