namespace backend.DTOs
{
    public class UserSummaryDto
    {
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? ProfilePic { get; set; }
        public string? Bio { get; set; }
    }

    public class UserProfileDto
    {
        public int Id { get; set; }
        public string Username { get; set; } = string.Empty;
        public string? ProfilePic { get; set; }
        public string? Bio { get; set; }
        public DateTime CreatedAt { get; set; }
        public int FollowersCount { get; set; }
        public int FollowingCount { get; set; }
        public int PostsCount { get; set; }
        public string? IsFollowing { get; set; }
        public bool FollowsYou { get; set; }
        public bool IsPrivate { get; set; }
        public bool BlockedByYou { get; set; }
        /// <summary>Whether you may see this person's posts (yours, public, or an approved follow).</summary>
        public bool CanSeePosts { get; set; }
    }
}