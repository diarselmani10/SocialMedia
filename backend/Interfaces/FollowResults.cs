
namespace backend.Interfaces
{
    /// <summary>Success = request sent (private account); Followed = following now (public account).</summary>
    public enum SendFollowResult { Success, Followed, CannotFollowSelf, AlreadySent, UserNotFound, Blocked }
    public enum AcceptFollowResult { Success, NotFound, AlreadyAccepted }
    public enum RemoveFollowerResult { Success, NotFound }
    public enum UnfollowResult { Success, NotFound }
}