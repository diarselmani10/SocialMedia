namespace backend.Security
{
    /// <summary>
    /// Limits against password guessing, spam and bot sign-ups.
    /// Override any of these with configuration, e.g. RateLimits__PostsPerMinute=20.
    /// </summary>
    public class RateLimitSettings
    {
        public const string Section = "RateLimits";

        /// <summary>Failed logins for one account before it is locked.</summary>
        public int FailedLoginsPerAccount { get; set; } = 5;
        public int LockoutMinutes { get; set; } = 15;

        /// <summary>Login and Google sign-in attempts per visitor.</summary>
        public int LoginsPerMinute { get; set; } = 20;

        public int SignupsPerHourPerVisitor { get; set; } = 10;
        /// <summary>Across everyone; forwarded addresses can be faked, this can't.</summary>
        public int SignupsPerHourTotal { get; set; } = 100;

        /// <summary>New posts, comments and image uploads per user.</summary>
        public int PostsPerMinute { get; set; } = 10;
        public int MessagesPerMinute { get; set; } = 30;
        /// <summary>Likes, unlikes, follows and unfollows per user.</summary>
        public int SocialActionsPerMinute { get; set; } = 60;
    }

    public static class RateLimitPolicies
    {
        public const string Login = "login";
        public const string Signup = "signup";
        public const string Posting = "posting";
        public const string Messaging = "messaging";
        public const string Social = "social";
    }
}
