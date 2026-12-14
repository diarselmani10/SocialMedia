using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Data
{
    /// <summary>
    /// Who can see whose posts. You always see your own. Otherwise the author must
    /// not have blocked you (or been blocked by you), and must be public or have
    /// approved your follow.
    /// </summary>
    public static class Visibility
    {
        public static IQueryable<Post> VisibleTo(this IQueryable<Post> posts, AppDbContext db, int viewerId) =>
            posts.Where(p =>
                p.UserId == viewerId ||
                ((!p.User.IsPrivate ||
                  db.Follows.Any(f => f.FollowerId == viewerId && f.FollowingId == p.UserId && f.Status == FollowStatus.Accepted)) &&
                 !db.Blocks.Any(b => (b.BlockerId == viewerId && b.BlockedId == p.UserId) ||
                                     (b.BlockerId == p.UserId && b.BlockedId == viewerId))));

        public static Task<bool> IsBlockedEitherWayAsync(this AppDbContext db, int a, int b) =>
            db.Blocks.AnyAsync(x => (x.BlockerId == a && x.BlockedId == b) || (x.BlockerId == b && x.BlockedId == a));

        public static Task<bool> CanSeePostAsync(this AppDbContext db, int postId, int viewerId) =>
            db.Posts.Where(p => p.Id == postId).VisibleTo(db, viewerId).AnyAsync();
    }
}
