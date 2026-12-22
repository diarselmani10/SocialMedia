
using backend.Data;
using backend.DTOs;
using backend.Interfaces;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services
{
    public class FollowService : IFollowService
    {
        public const int MaxSuggestions = 50;

        private readonly AppDbContext _context;

        public FollowService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<SendFollowResult> SendFollowRequestAsync(int userId, int targetUserId)
        {
            if (userId == targetUserId) return SendFollowResult.CannotFollowSelf;

            var target = await _context.Users.FindAsync(targetUserId);
            if (target == null) return SendFollowResult.UserNotFound;
            if (await _context.IsBlockedEitherWayAsync(userId, targetUserId)) return SendFollowResult.Blocked;

            var existing = await _context.Follows
                .FirstOrDefaultAsync(f => f.FollowerId == userId && f.FollowingId == targetUserId);
            if (existing != null) return SendFollowResult.AlreadySent;

            // Public accounts: following is instant. Private accounts: the owner approves.
            var instant = !target.IsPrivate;
            _context.Follows.Add(new Follow
            {
                FollowerId = userId,
                FollowingId = targetUserId,
                Status = instant ? FollowStatus.Accepted : FollowStatus.Pending,
                CreatedAt = DateTime.UtcNow
            });

            if (instant)
            {
                var follower = await _context.Users.FindAsync(userId);
                _context.Notifications.Add(new Notification
                {
                    UserId = targetUserId,
                    ActorId = userId,
                    Type = "follow",
                    Message = $"{follower?.Username} started following you.",
                    CreatedAt = DateTime.UtcNow
                });
            }

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException) when (_context.Follows.AsNoTracking()
                .Any(f => f.FollowerId == userId && f.FollowingId == targetUserId))
            {
                return SendFollowResult.AlreadySent; // sent twice at once
            }
            return instant ? SendFollowResult.Followed : SendFollowResult.Success;
        }

        public async Task<AcceptFollowResult> AcceptFollowRequestAsync(int userId, int followerId)
        {
            var follow = await _context.Follows
                .FirstOrDefaultAsync(f => f.FollowerId == followerId && f.FollowingId == userId);
            if (follow == null) return AcceptFollowResult.NotFound;
            if (follow.Status == FollowStatus.Accepted) return AcceptFollowResult.AlreadyAccepted;

            var currentUser = await _context.Users.FindAsync(userId);

            _context.Notifications.Add(new Notification
            {
                UserId = followerId,
                ActorId = userId,
                Type = "follow_accepted",
                Message = $"{currentUser!.Username} accepted your follow request.",
                CreatedAt = DateTime.UtcNow
            });

            follow.Status = FollowStatus.Accepted;
            await _context.SaveChangesAsync();
            return AcceptFollowResult.Success;
        }

        public async Task<RemoveFollowerResult> RemoveFollowerAsync(int userId, int followerId)
        {
            var follow = await _context.Follows
                .FirstOrDefaultAsync(f => f.FollowerId == followerId && f.FollowingId == userId);
            if (follow == null) return RemoveFollowerResult.NotFound;

            _context.Follows.Remove(follow);
            await _context.SaveChangesAsync();
            return RemoveFollowerResult.Success;
        }

        public async Task<UnfollowResult> UnfollowAsync(int userId, int targetUserId)
        {
            var follow = await _context.Follows
                .FirstOrDefaultAsync(f => f.FollowerId == userId && f.FollowingId == targetUserId);
            if (follow == null) return UnfollowResult.NotFound;

            _context.Follows.Remove(follow);
            await _context.SaveChangesAsync();
            return UnfollowResult.Success;
        }

        public async Task<List<FollowRequestDto>> GetFollowRequestsAsync(int userId)
        {
            return await _context.Follows
                .AsNoTracking()
                .Where(f => f.FollowingId == userId && f.Status == FollowStatus.Pending)
                .Select(f => new FollowRequestDto
                {
                    Id = f.Id,
                    FollowerId = f.FollowerId,
                    Username = f.Follower.Username,
                    ProfilePic = f.Follower.ProfilePic,
                    CreatedAt = f.CreatedAt
                })
                .ToListAsync();
        }

        public async Task<List<FollowerDto>> GetFollowersAsync(int userId)
        {
            return await _context.Follows
                .AsNoTracking()
                .Where(f => f.FollowingId == userId && f.Status == FollowStatus.Accepted)
                .Select(f => new FollowerDto
                {
                    FollowerId = f.FollowerId,
                    Username = f.Follower.Username,
                    ProfilePic = f.Follower.ProfilePic
                })
                .ToListAsync();
        }

        public async Task<List<FollowingDto>> GetFollowingAsync(int userId)
        {
            return await _context.Follows
                .AsNoTracking()
                .Where(f => f.FollowerId == userId && f.Status == FollowStatus.Accepted)
                .Select(f => new FollowingDto
                {
                    FollowingId = f.FollowingId,
                    Username = f.Following.Username,
                    ProfilePic = f.Following.ProfilePic
                })
                .ToListAsync();
        }

        public async Task<List<AvailableFriendDto>> GetAvailableFriendsAsync(int userId)
        {
            return await _context.Users
                .AsNoTracking()
                .Where(u => u.Id != userId &&
                            !_context.Follows.Any(f => f.FollowerId == userId && f.FollowingId == u.Id) &&
                            !_context.Blocks.Any(b => (b.BlockerId == userId && b.BlockedId == u.Id) ||
                                                      (b.BlockerId == u.Id && b.BlockedId == userId)))
                // Suggestions, not a directory: newest accounts only, so one request
                // can't download everyone.
                .OrderByDescending(u => u.Id)
                .Take(MaxSuggestions)
                .Select(u => new AvailableFriendDto
                {
                    Id = u.Id,
                    Username = u.Username,
                    ProfilePic = u.ProfilePic,
                    Bio = u.Bio,
                    FollowsYou = _context.Follows.Any(f =>
                        f.FollowerId == u.Id &&
                        f.FollowingId == userId &&
                        f.Status == FollowStatus.Accepted),
                    IsPending = _context.Follows.Any(f =>
                        f.FollowerId == userId &&
                        f.FollowingId == u.Id &&
                        f.Status == FollowStatus.Pending)
                })
                .ToListAsync();
        }
    }
}