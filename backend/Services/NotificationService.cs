using backend.Data;
using backend.DTOs;
using backend.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace backend.Services
{
    public class NotificationService : INotificationService
    {
        public const int DefaultLimit = 50;
        private const int PreviewLength = 120;

        private readonly AppDbContext _context;

        public NotificationService(AppDbContext context)
        {
            _context = context;
        }

        /// <summary>The user's most recent notifications, read and unread, newest first.</summary>
        public async Task<List<NotificationResponseDto>> GetNotificationsAsync(int userId, int limit = DefaultLimit)
        {
            limit = Math.Clamp(limit, 1, 100);

            var notifications = await _context.Notifications
                .AsNoTracking()
                .Where(n => n.UserId == userId)
                .OrderByDescending(n => n.CreatedAt)
                .ThenByDescending(n => n.Id)
                .Take(limit)
                .Select(n => new NotificationResponseDto
                {
                    Id = n.Id,
                    Type = n.Type,
                    Message = n.Message,
                    IsRead = n.IsRead,
                    CreatedAt = n.CreatedAt,
                    Actor = n.Actor == null
                        ? null
                        : new NotificationActorDto
                        {
                            Id = n.Actor.Id,
                            Username = n.Actor.Username,
                            ProfilePic = n.Actor.ProfilePic
                        },
                    PostId = n.PostId,
                    PostPreview = n.Post == null ? null : n.Post.Content,
                    PostImageUrl = n.Post == null ? null : n.Post.ImageUrl
                })
                .ToListAsync();

            // Trim previews here rather than in SQL so it behaves the same on every provider.
            foreach (var n in notifications)
            {
                if (n.PostPreview is { Length: > PreviewLength })
                    n.PostPreview = n.PostPreview[..PreviewLength].TrimEnd() + "…";
            }

            return notifications;
        }

        public async Task MarkAllReadAsync(int userId)
        {
            await _context.Notifications
                .Where(n => n.UserId == userId && !n.IsRead)
                .ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true));
        }

        public async Task<int> GetUnreadCountAsync(int userId)
        {
            return await _context.Notifications
                .CountAsync(n => n.UserId == userId && !n.IsRead);
        }
    }
}
