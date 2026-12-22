import { useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  Grid3x3,
  Heart,
  Loader2,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Rows3,
  ShieldOff,
} from "lucide-react";
import api from "../Api";
import TextTile from "../components/TextTile";
import AccountMenu from "../components/AccountMenu";
import PostCard from "../components/PostCard";
import FeedEnd from "../components/FeedEnd";
import Avatar from "../components/Avatar";
import { gradientFor } from "../utils/gradient";
import RichText from "../components/RichText";
import Modal from "../components/Modal";
import Menu from "../components/Menu";
import { apiErrorMessage } from "../utils/apiError";
import { useAuth } from "../context/useAuth";
import { useToast } from "../context/ToastContext";
import { usePostList } from "../hooks/usePostList";
import { fetchUserProfile } from "../hooks/useCurrentUser";
import { monthYear } from "../utils/timeAgo";
import { optimizeCloudinaryUrl } from "../utils/cloudinary";
import type { UserProfile } from "../types/UserProfile";

const TABS = [
  { id: "grid", label: "Grid", icon: Grid3x3 },
  { id: "list", label: "List", icon: Rows3 },
] as const;

function Stat({
  value,
  label,
  to,
}: {
  value: number;
  label: string;
  to?: string;
}) {
  const body = (
    <>
      <strong className="block text-[17px] font-bold text-ink-deep sm:inline sm:text-[26px] sm:tracking-[-0.02em]">
        {value.toLocaleString()}
      </strong>{" "}
      <span className="text-[13px] text-steel sm:text-sm">{label}</span>
    </>
  );
  return to ? (
    <Link to={to} className="text-center hover:opacity-70 sm:text-left">
      {body}
    </Link>
  ) : (
    <span className="text-center sm:text-left">{body}</span>
  );
}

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
  const [isPrivate, setIsPrivate] = useState(profile.isPrivate);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      let profilePic = profile.profilePic;
      if (file) {
        const form = new FormData();
        form.append("file", file);
        profilePic = (await api.post("/post/upload", form)).data.url;
      }
      return (
        await api.patch("/user", { bio: bio.trim(), profilePic, isPrivate })
      ).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", profile.id] });
      // Avatars are embedded in posts; refresh lists so the new photo shows everywhere.
      queryClient.invalidateQueries({ queryKey: ["userPosts", profile.id] });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["followRequests"] });
      queryClient.invalidateQueries({ queryKey: ["moments"] });
      toast("Profile updated");
      onClose();
    },
    onError: (error) =>
      toast(apiErrorMessage(error, "Couldn't save your profile"), "error"),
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
          className="btn-primary btn-compact"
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
        <label className="relative -mt-12 inline-block cursor-pointer rounded-avatar ring-4 ring-surface">
          {preview ? (
            <img
              src={preview}
              alt=""
              className="h-24 w-24 rounded-avatar object-cover"
            />
          ) : (
            <Avatar
              src={profile.profilePic}
              name={profile.username}
              size={96}
            />
          )}
          <span className="absolute inset-0 flex items-center justify-center rounded-avatar bg-black/35 text-white transition hover:bg-black/50">
            <Camera size={24} />
          </span>
          <span className="sr-only">Change profile photo</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              if (preview) URL.revokeObjectURL(preview);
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

        <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-lg border border-hairline-soft p-4">
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(e) => setIsPrivate(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
          />
          <span>
            <span className="flex items-center gap-1.5 font-semibold text-ink-deep">
              <Lock size={15} /> Private account
            </span>
            <span className="mt-0.5 block text-sm text-steel">
              {isPrivate
                ? "Only followers you approve can see your posts. New followers send a request."
                : "Anyone can see your posts and follow you without a request."}
            </span>
          </span>
        </label>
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
  const tab = search.get("tab") === "list" ? "list" : "grid";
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

  const canSeePosts = !!profile?.canSeePosts && !profile?.blockedByYou;
  const posts = usePostList(["userPosts", id], `/post/user/${id}`, canSeePosts);

  const follow = useMutation({
    mutationFn: () =>
      profile?.isFollowing
        ? api.delete(`/follow/${id}`)
        : api.post(`/follow/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", id] });
      queryClient.invalidateQueries({ queryKey: ["availableFriends"] });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["moments"] });
    },
    onError: (error) =>
      toast(
        apiErrorMessage(error, "Couldn't update follow. Try again."),
        "error",
      ),
  });

  const block = useMutation({
    mutationFn: (blockIt: boolean) =>
      blockIt ? api.post(`/user/${id}/block`) : api.delete(`/user/${id}/block`),
    onSuccess: (_res, blockIt) => {
      queryClient.invalidateQueries({ queryKey: ["user", id] });
      queryClient.invalidateQueries({ queryKey: ["availableFriends"] });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      queryClient.invalidateQueries({ queryKey: ["explorePosts"] });
      queryClient.invalidateQueries({ queryKey: ["moments"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast(
        blockIt
          ? `Blocked @${profile?.username}`
          : `Unblocked @${profile?.username}`,
      );
    },
    onError: (error) =>
      toast(
        apiErrorMessage(error, "Couldn't update the block. Try again."),
        "error",
      ),
  });

  const message = useMutation({
    mutationFn: async () =>
      (await api.post(`/conversations/${id}`)).data.conversationId as number,
    onSuccess: (conversationId) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      navigate("/messages", { state: { conversationId } });
    },
  });

  const goBack = () =>
    window.history.state?.idx > 0 ? navigate(-1) : navigate("/");

  // Phone top bar: back (or account menu on your own profile) + username.
  const topBar = (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-hairline-soft bg-surface px-4 md:hidden">
      {own ? (
        <AccountMenu variant="header" />
      ) : (
        <button onClick={goBack} className="icon-btn -ml-2" aria-label="Back">
          <ArrowLeft size={22} />
        </button>
      )}
      <h1 className="truncate text-lg font-bold">
        {profile?.username ?? "Profile"}
      </h1>
    </header>
  );

  if (isLoading || isError || !profile)
    return (
      <div className="w-full min-w-0">
        {topBar}
        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 size={26} className="animate-spin text-primary" />
          </div>
        ) : (
          <div className="px-6 py-20 text-center">
            <h2 className="font-display text-2xl font-bold">
              This account doesn't exist
            </h2>
            <p className="mt-2 text-steel">
              The link may be wrong, or the account was removed.
            </p>
            <Link to="/explore?tab=people" className="btn-secondary mt-5">
              Find people
            </Link>
          </div>
        )}
      </div>
    );

  const followLabel =
    profile.isFollowing === "accepted"
      ? "Following"
      : profile.isFollowing === "pending"
        ? "Requested"
        : "Follow";

  const buttons = isOwner ? (
    <button
      onClick={() => setEditing(true)}
      className="btn-ghost btn-compact h-9 flex-1 sm:flex-none"
    >
      Edit profile
    </button>
  ) : profile.blockedByYou ? (
    <button
      onClick={() => block.mutate(false)}
      disabled={block.isPending}
      className="btn-ghost btn-compact h-9 flex-1 sm:flex-none"
    >
      Unblock
    </button>
  ) : (
    <>
      <button
        onClick={() => follow.mutate()}
        disabled={follow.isPending}
        className={`group btn-compact h-9 flex-1 sm:flex-none ${
          profile.isFollowing
            ? "btn-ghost hover:border-critical/40 hover:bg-critical-soft hover:text-critical"
            : "btn-primary"
        }`}
      >
        {profile.isFollowing ? (
          <>
            <span className="group-hover:hidden">{followLabel}</span>
            <span className="hidden group-hover:inline">
              {profile.isFollowing === "pending"
                ? "Cancel request"
                : "Unfollow"}
            </span>
          </>
        ) : (
          followLabel
        )}
      </button>
      <button
        onClick={() => message.mutate()}
        disabled={message.isPending}
        className="btn-ghost btn-compact h-9 flex-1 sm:flex-none"
      >
        Message
      </button>
      <Menu
        label={`More options for ${profile.username}`}
        trigger={<MoreHorizontal size={20} />}
        items={[
          {
            label: `Block @${profile.username}`,
            icon: <ShieldOff size={17} />,
            danger: true,
            onSelect: () => {
              if (
                window.confirm(
                  `Block @${profile.username}? They won't be able to message you, follow you or see your posts, and you'll stop following each other.`,
                )
              )
                block.mutate(true);
            },
          },
        ]}
      />
    </>
  );

  return (
    <div className="w-full min-w-0 pb-6">
      {topBar}

      {/* Header: black band (dark tokens) with avatar, name, actions and counts */}
      <section
        data-theme="dark"
        className="bg-band px-4 pb-6 pt-5 text-ink md:px-12 md:pb-9 md:pt-12"
      >
        <div className="mx-auto max-w-[1100px]">
          <div className="flex items-center gap-6 sm:gap-8">
            <span className="hidden sm:block">
              <Avatar
                src={profile.profilePic}
                name={profile.username}
                size={148}
                className="ring-[5px] ring-white"
              />
            </span>
            <span className="sm:hidden">
              <Avatar
                src={profile.profilePic}
                name={profile.username}
                size={84}
              />
            </span>

            <div className="min-w-0 flex-1 ">
              <div className="hidden flex-wrap items-center gap-3 sm:flex">
                <h1 className="mr-auto truncate text-[34px] font-bold leading-tight tracking-[-0.03em] lg:text-[44px]">
                  {profile.username}
                  {profile.isPrivate && (
                    <Lock
                      size={18}
                      className="ml-2 inline align-baseline text-steel"
                      aria-label="Private account"
                    />
                  )}
                </h1>
                {buttons}
              </div>
              <div className="flex justify-around gap-6 sm:mt-4 sm:justify-start sm:gap-8">
                <Stat
                  value={profile.postsCount}
                  label={profile.postsCount === 1 ? "post" : "posts"}
                />
                <Stat
                  value={profile.followersCount}
                  label={
                    profile.followersCount === 1 ? "follower" : "followers"
                  }
                  to={isOwner ? "/followers" : undefined}
                />
                <Stat
                  value={profile.followingCount}
                  label="following"
                  to={isOwner ? "/following" : undefined}
                />
              </div>
              <div className="mt-5 hidden sm:block">
                <ProfileBio profile={profile} isOwner={isOwner} />
              </div>
            </div>
          </div>

          {/* Phone: bio and buttons below the avatar row */}
          <div className="mt-4 sm:hidden">
            <p className="font-display text-xl font-bold tracking-[-0.02em]">
              {profile.username}
            </p>
            <ProfileBio profile={profile} isOwner={isOwner} />
            <div className="mt-4 flex gap-2">{buttons}</div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1196px] md:px-12">
        {profile.blockedByYou ? (
          <div className="mt-5 flex flex-col items-center gap-3 rounded-lg border border-hairline bg-surface px-6 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-ink-deep text-ink-deep">
              <ShieldOff size={28} strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-2xl font-bold">
              You blocked @{profile.username}
            </h2>
            <p className="max-w-xs text-[15px] text-steel">
              They can't message you, follow you or see your posts. Unblock them
              to change that.
            </p>
          </div>
        ) : !canSeePosts ? (
          <div className="mt-5 flex flex-col items-center gap-3 rounded-lg border border-hairline bg-surface px-6 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-ink-deep text-ink-deep">
              <Lock size={28} strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-2xl font-bold">
              This account is private
            </h2>
            <p className="max-w-xs text-[15px] text-steel">
              {profile.isFollowing === "pending"
                ? "Your follow request is waiting for approval."
                : "Follow this account to see their photos and posts."}
            </p>
          </div>
        ) : (
          <>
            {/* Grid / list switch */}
            <div
              role="tablist"
              className="mb-0.5 flex justify-center gap-14 border-b border-hairline md:mb-6 md:mt-2.5 md:justify-start md:gap-7"
            >
              {TABS.map(({ id: tabId, label, icon: Icon }) => {
                const active = tab === tabId;
                return (
                  <button
                    key={tabId}
                    role="tab"
                    aria-selected={active}
                    onClick={() =>
                      setSearch(tabId === "list" ? { tab: "list" } : {}, {
                        replace: true,
                      })
                    }
                    className={`-mb-px flex items-center gap-2 border-b-[3px] py-3.5 text-[15px] font-semibold transition ${
                      active
                        ? "border-primary text-ink-deep"
                        : "border-transparent text-steel hover:text-ink-deep"
                    }`}
                  >
                    <Icon size={16} strokeWidth={2.2} />
                    {label}
                  </button>
                );
              })}
            </div>

            {posts.isLoading ? (
              <div className="grid grid-cols-3 gap-0.5 sm:gap-1">
                {Array.from({ length: 6 }, (_, i) => (
                  <div
                    key={i}
                    className="aspect-square animate-pulse bg-surface-soft"
                  />
                ))}
              </div>
            ) : posts.posts.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-ink-deep text-ink-deep">
                  <Camera size={30} strokeWidth={1.6} />
                </span>
                <h2 className="font-display text-2xl font-bold">
                  {isOwner ? "Share your first post" : "No posts yet"}
                </h2>
                <p className="max-w-xs text-[15px] text-steel">
                  {isOwner
                    ? "Photos and posts you share will show up on your profile."
                    : `When ${profile.username} posts, you'll see it here.`}
                </p>
              </div>
            ) : tab === "grid" ? (
              <div className="grid grid-cols-3 gap-0.5 md:gap-2.5">
                {posts.posts.map((p, i) => {
                  // The newest photo is shown big, with two beside it.
                  const big = i === 0 && !!p.imageUrl && posts.posts.length > 2;
                  return (
                    <Link
                      key={p.id}
                      to={`/post/${p.id}`}
                      className={`group relative block overflow-hidden bg-surface-soft md:rounded-md ${big ? "col-span-2 row-span-2" : "aspect-square md:aspect-[3/2]"}`}
                      aria-label={`Post: ${p.content.slice(0, 60) || "photo"}`}
                    >
                      {p.imageUrl ? (
                        <img
                          src={optimizeCloudinaryUrl(
                            p.imageUrl,
                            big ? 1000 : 500,
                            big ? 1000 : 500,
                          )}
                          alt=""
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <TextTile post={p} interactive={false} />
                      )}
                      {/* Counts on hover, desktop */}
                      <span className="absolute inset-0 hidden items-center justify-center gap-6 bg-black/35 text-[15px] font-bold text-white group-hover:flex">
                        <span className="flex items-center gap-1.5">
                          <Heart size={20} className="fill-white" />{" "}
                          {p.likesCount}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MessageCircle
                            size={20}
                            className="-scale-x-100 fill-white"
                          />{" "}
                          {p.commentsCount}
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="max-w-[660px] pt-4 md:pt-0">
                {posts.posts.map((p, i) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    currentUserId={user?.userId}
                    last={!posts.hasNextPage && i === posts.posts.length - 1}
                  />
                ))}
              </div>
            )}

            <FeedEnd
              hasNextPage={!!posts.hasNextPage}
              isFetchingNextPage={posts.isFetchingNextPage}
              fetchNextPage={() => posts.fetchNextPage()}
              isEmpty={posts.posts.length === 0}
            />
          </>
        )}
      </div>

      {isOwner && editing && (
        <EditProfileModal
          profile={profile}
          open={editing}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}

function ProfileBio({
  profile,
  isOwner,
}: {
  profile: UserProfile;
  isOwner: boolean;
}) {
  return (
    <div className="space-y-1.5 text-[15px] leading-snug">
      {profile.followsYou && !isOwner && (
        <p className="inline-block rounded-md bg-surface-soft px-1.5 py-0.5 text-xs font-semibold text-steel">
          Follows you
        </p>
      )}
      {profile.bio ? (
        <RichText text={profile.bio} className="text-ink" />
      ) : (
        isOwner && (
          <p className="text-stone">Add a bio so people know who you are.</p>
        )
      )}
      <p className="flex items-center gap-1.5 text-sm text-stone">
        <CalendarDays size={15} /> Joined {monthYear(profile.createdAt)}
      </p>
    </div>
  );
}
