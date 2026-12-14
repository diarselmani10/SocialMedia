
using backend.DTOs;

namespace backend.Interfaces
{
    public enum UpdateProfileResult { Success, NotFound, ImageNotAllowed }
    public enum BlockResult { Success, CannotBlockSelf, UserNotFound }

    public interface IUserService
    {
        Task<List<UserSummaryDto>> GetAllUsersAsync(int currentUserId);
        Task<List<UserSummaryDto>> SearchUsersAsync(string query, int currentUserId);
        Task<UserProfileDto?> GetUserByIdAsync(int id, int currentUserId);
        Task<UserProfileDto?> GetUserByUsernameAsync(string username, int currentUserId);
        Task<(UpdateProfileResult Result, UserSummaryDto? User)> UpdateProfileAsync(int userId, UpdateProfileDto dto);
        Task<BlockResult> BlockAsync(int userId, int targetId);
        Task<bool> UnblockAsync(int userId, int targetId);
    }
}