using backend.Services;

using backend.DTOs;

namespace backend.Interfaces
{
    public interface INotificationService
    {
        Task<List<NotificationResponseDto>> GetNotificationsAsync(int userId, int limit = NotificationService.DefaultLimit);
        Task MarkAllReadAsync(int userId);
        Task<int> GetUnreadCountAsync(int userId);
    }
}