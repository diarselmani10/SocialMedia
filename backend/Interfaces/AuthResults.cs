
namespace backend.Interfaces
{
    public enum RegisterResult { Success, UserAlreadyExists }

    public class LoginResult
    {
        public bool Success { get; init; }
        public string? AccessToken { get; init; }
        public string? RawRefreshToken { get; init; }
        public DateTime RefreshTokenExpiresAt { get; init; }
        /// <summary>Set when the account is locked after too many wrong passwords.</summary>
        public TimeSpan? LockedFor { get; init; }
    }

    public class RefreshResult
    {
        public bool Success { get; init; }
        public string? AccessToken { get; init; }
        public string? RawRefreshToken { get; init; }
        public DateTime RefreshTokenExpiresAt { get; init; }
    }
}