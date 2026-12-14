
using backend.Data;
using backend.DTOs;
using backend.Interfaces;
using backend.Models;
using backend.Security;
using Microsoft.EntityFrameworkCore;

namespace backend.Services
{
    public class UserService : IUserService
    {
        private readonly AppDbContext _context;
        private readonly IImageUrlPolicy? _images;

        public UserService(AppDbContext context, IImageUrlPolicy? images = null)
        {
            _context = context;
            _images = images;
        }

        public async Task<List<UserSummaryDto>> GetAllUsersAsync(int currentUserId)
        {
            return await _context.Users
                .AsNoTracking()
                .Where(u => u.Id != currentUserId)
                .Select(u => new UserSummaryDto
                {
                    Id = u.Id,
                    Username = u.Username,
                    ProfilePic = u.ProfilePic,
                    Bio = u.Bio
                })
                .ToListAsync();
        }

        public async Task<List<UserSummaryDto>> SearchUsersAsync(string query, int currentUserId)
        {
            if (string.IsNullOrWhiteSpace(query)) return new List<UserSummaryDto>();

            var loweredQuery = query.ToLower();

            return await _context.Users
                .AsNoTracking()
                .Where(u => u.Id != currentUserId && u.Username.ToLower().Contains(loweredQuery))
                .Where(u => !_context.Blocks.Any(b => (b.BlockerId == currentUserId && b.BlockedId == u.Id) ||
                                                      (b.BlockerId == u.Id && b.BlockedId == currentUserId)))
                .Select(u => new UserSummaryDto
                {
                    Id = u.Id,
                    Username = u.Username,
                    ProfilePic = u.ProfilePic,
                    Bio = u.Bio
                })
                .Take(10)
                .ToListAsync();
        }

        public async Task<UserProfileDto?> GetUserByIdAsync(int id, int currentUserId)
        {
            // Someone who blocked you looks like they don't exist.
            if (id != currentUserId &&
                await _context.Blocks.AnyAsync(b => b.BlockerId == id && b.BlockedId == currentUserId))
                return null;

            return await _context.Users
                .AsNoTracking()
                .Where(u => u.Id == id)
                .Select(u => new UserProfileDto
                {
                    Id = u.Id,
                    Username = u.Username,
                    ProfilePic = u.ProfilePic,
                    Bio = u.Bio,
                    CreatedAt = u.CreatedAt,
                    FollowersCount = u.Followers.Count(f => f.Status == FollowStatus.Accepted),
                    FollowingCount = u.Following.Count(f => f.Status == FollowStatus.Accepted),
                    PostsCount = u.Posts.Count,
                    IsPrivate = u.IsPrivate,
                    BlockedByYou = _context.Blocks.Any(b => b.BlockerId == currentUserId && b.BlockedId == u.Id),
                    CanSeePosts = u.Id == currentUserId ||
                        (!_context.Blocks.Any(b => b.BlockerId == currentUserId && b.BlockedId == u.Id) &&
                         (!u.IsPrivate || u.Followers.Any(f => f.FollowerId == currentUserId && f.Status == FollowStatus.Accepted))),
                    FollowsYou = u.Following.Any(f => f.FollowingId == currentUserId && f.Status == FollowStatus.Accepted),
                    IsFollowing = u.Followers
                        .Where(f => f.FollowerId == currentUserId)
                        .Select(f => f.Status)
                        .FirstOrDefault()
                })
                .FirstOrDefaultAsync();
        }
        // Used to resolve @mentions. Usernames are unique case-insensitively (see AuthService).
        public async Task<UserProfileDto?> GetUserByUsernameAsync(string username, int currentUserId)
        {
            if (string.IsNullOrWhiteSpace(username)) return null;
            var lowered = username.Trim().TrimStart('@').ToLower();

            var id = await _context.Users
                .Where(u => u.Username.ToLower() == lowered)
                .Select(u => (int?)u.Id)
                .FirstOrDefaultAsync();

            return id == null ? null : await GetUserByIdAsync(id.Value, currentUserId);
        }

        public async Task<(UpdateProfileResult Result, UserSummaryDto? User)> UpdateProfileAsync(int userId, UpdateProfileDto dto)
        {
            var user = await _context.Users.FindAsync(userId);
            if (user == null) return (UpdateProfileResult.NotFound, null);

            // Only images uploaded through the app; keeping the current photo is always fine.
            if (dto.ProfilePic != null && dto.ProfilePic != user.ProfilePic && _images?.IsAllowed(dto.ProfilePic) == false)
                return (UpdateProfileResult.ImageNotAllowed, null);

            if (dto.Bio != null) user.Bio = dto.Bio;
            if (dto.ProfilePic != null) user.ProfilePic = dto.ProfilePic;

            if (dto.IsPrivate is bool isPrivate && isPrivate != user.IsPrivate)
            {
                user.IsPrivate = isPrivate;
                // Going public: people waiting for approval become followers, as on other apps.
                if (!isPrivate)
                    foreach (var waiting in await _context.Follows
                                 .Where(f => f.FollowingId == userId && f.Status == FollowStatus.Pending)
                                 .ToListAsync())
                        waiting.Status = FollowStatus.Accepted;
            }

            await _context.SaveChangesAsync();

            return (UpdateProfileResult.Success, new UserSummaryDto
            {
                Id = user.Id,
                Username = user.Username,
                ProfilePic = user.ProfilePic,
                Bio = user.Bio
            });
        }

        /// <summary>Block someone: removes follows both ways; messages, follows and posts stop both ways.</summary>
        public async Task<BlockResult> BlockAsync(int userId, int targetId)
        {
            if (userId == targetId) return BlockResult.CannotBlockSelf;
            if (!await _context.Users.AnyAsync(u => u.Id == targetId)) return BlockResult.UserNotFound;

            if (!await _context.Blocks.AnyAsync(b => b.BlockerId == userId && b.BlockedId == targetId))
                _context.Blocks.Add(new Block { BlockerId = userId, BlockedId = targetId, CreatedAt = DateTime.UtcNow });

            var follows = await _context.Follows
                .Where(f => (f.FollowerId == userId && f.FollowingId == targetId) ||
                            (f.FollowerId == targetId && f.FollowingId == userId))
                .ToListAsync();
            _context.Follows.RemoveRange(follows);

            await _context.SaveChangesAsync();
            return BlockResult.Success;
        }

        public async Task<bool> UnblockAsync(int userId, int targetId)
        {
            var block = await _context.Blocks.FirstOrDefaultAsync(b => b.BlockerId == userId && b.BlockedId == targetId);
            if (block == null) return false;
            _context.Blocks.Remove(block);
            await _context.SaveChangesAsync();
            return true;
        }
    }
}