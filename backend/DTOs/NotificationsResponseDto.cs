namespace backend.DTOs
{
    public class NotificationActorDto
    {
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? ProfilePic { get; set; }
    }

    public class NotificationResponseDto
    {
        public int Id { get; set; }
        public string Type { get; set; } = null!;
        public string Message { get; set; } = null!;
        public bool IsRead { get; set; }
        public DateTime CreatedAt { get; set; }

        /// <summary>Who triggered it; null for notifications created before this was tracked.</summary>
        public NotificationActorDto? Actor { get; set; }

        /// <summary>The post it is about (likes, comments), with a short preview.</summary>
        public int? PostId { get; set; }
        public string? PostPreview { get; set; }
        public string? PostImageUrl { get; set; }
    }
}
