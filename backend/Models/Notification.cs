namespace backend.Models
{
    public class Notification
    {
        public int Id { get; set; }

        // Recipient
        public int UserId { get; set; }
        public User User { get; set; } = null!;

        // Who triggered it (liker, commenter, accepter). Null for old rows or deleted users.
        public int? ActorId { get; set; }
        public User? Actor { get; set; }

        // The post it is about, if any (likes and comments).
        public int? PostId { get; set; }
        public Post? Post { get; set; }

        public string Type { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public bool IsRead { get; set; } = false;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
