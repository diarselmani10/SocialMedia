namespace backend.DTOs
{
    public class PostResponseDto
    {
        public int Id { get; set; }
        public string Content { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public DateTime CreatedAt { get; set; }
        public int UserId { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? ProfilePic { get; set; }
        public int LikesCount { get; set; }
        public bool IsLikedByCurrentUser { get; set; }
        public int CommentsCount { get; set; }

        /// <summary>Only filled for a single post (GET /api/post/{id}); lists send CommentsCount instead.</summary>
        public List<CommentResponseDto> Comments { get; set; } = new();
    }
}