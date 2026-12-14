
namespace backend.Interfaces
{
    /// <summary>EmailAlreadyRegistered gets the same reply as Success, so sign-up doesn't reveal who has an account.</summary>
    public enum RegisterResult { Success, UsernameTaken, EmailAlreadyRegistered }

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