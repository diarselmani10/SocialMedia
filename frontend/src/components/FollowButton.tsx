import { UserPlus } from "lucide-react";
import { useFollowUser } from "../hooks/useSuggestions";

/** Follow button for suggestion lists. Shows "Requested" once a request is pending. */
export default function FollowButton({
  userId,
  pending,
  compact = false,
}: {
  userId: number;
  pending: boolean;
  compact?: boolean;
}) {
  const follow = useFollowUser();
  const isSending = follow.isPending && follow.variables === userId;

  if (pending)
    return (
      <span
        className={`btn-ghost shrink-0 cursor-default ${compact ? "btn-compact" : ""} text-steel`}
      >
        Requested
      </span>
    );

  return (
    <button
      type="button"
      onClick={() => follow.mutate(userId)}
      disabled={isSending}
      className={`btn-primary shrink-0 ${compact ? "btn-compact" : ""} bg-ink-deep text-canvas shadow-none hover:bg-charcoal dark:text-canvas`}
    >
      {!compact && <UserPlus size={17} />}
      {isSending ? "…" : "Follow"}
    </button>
  );
}
