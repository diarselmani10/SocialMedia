namespace backend.Models
{
    /// <summary>BlockerId blocked BlockedId. Either direction stops messages, follows and seeing each other's posts.</summary>
    public class Block
    {
        public int Id { get; set; }
        public int BlockerId { get; set; }
        public User Blocker { get; set; } = null!;
        public int BlockedId { get; set; }
        public User Blocked { get; set; } = null!;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
