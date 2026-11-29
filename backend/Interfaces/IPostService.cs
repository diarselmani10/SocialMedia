using backend.DTOs;
using backend.Services;

namespace backend.Interfaces
{
    public interface IPostService
    {
        Task<PostResponseDto?> CreatePostAsync(int userId, PostDto dto);
        Task<List<PostResponseDto>> GetFeedAsync(int currentUserId, int? beforeId = null, int limit = PostService.DefaultPageSize);
        Task<List<PostResponseDto>> GetExploreAsync(int currentUserId, int? beforeId = null, int limit = PostService.DefaultPageSize);
        Task<List<PostResponseDto>> GetPostsByUserAsync(int userId, int currentUserId, int? beforeId = null, int limit = PostService.DefaultPageSize, bool mediaOnly = false);
        Task<List<PostResponseDto>> GetPostsByTagAsync(string tag, int currentUserId, int? beforeId = null, int limit = PostService.DefaultPageSize);
        Task<List<PostResponseDto>> GetMomentsAsync(int currentUserId);
        Task<PostResponseDto?> GetPostByIdAsync(int postId, int currentUserId);
        Task<List<TrendingTagDto>> GetTrendingTagsAsync(int limit = 8);
        Task<bool?> DeletePostAsync(int postId, int userId);
        Task<(UpdatePostResult Result, PostResponseDto? Post)> UpdatePostAsync(int postId, int userId, PostDto dto);
    }
}
