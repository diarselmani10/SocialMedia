using backend.DTOs;

namespace backend.Interfaces
{
    public interface ICommentService
    {
        Task<List<CommentResponseDto>?> GetCommentsForPostAsync(int postId, int? viewerId = null);
        Task<CommentResponseDto?> AddCommentAsync(int postId, int userId, CommentDto dto);
        Task<bool?> DeleteCommentAsync(int commentId, int userId);
        Task<(EditCommentsResults Result, CommentResponseDto? Comment)> EditCommentAsync(int commentId, int userId, CommentDto dto);
    }
}