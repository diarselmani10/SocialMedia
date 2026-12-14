namespace backend.Security
{
    /// <summary>Rejects passwords attackers try first. Length rules live on RegisterDto.</summary>
    public static class PasswordRules
    {
        // The most common 8+ character passwords from public breach lists.
        private static readonly HashSet<string> Common = new(StringComparer.OrdinalIgnoreCase)
        {
            "password", "password1", "password12", "password123", "password1234", "passw0rd", "p@ssw0rd", "p@ssword",
            "12345678", "123456789", "1234567890", "0123456789", "87654321", "11111111", "00000000", "12341234",
            "11223344", "12121212", "88888888", "99999999", "123123123", "1q2w3e4r", "1q2w3e4r5t", "1qaz2wsx",
            "qwerty12", "qwerty123", "qwertyuiop", "qwerty1234", "asdfghjkl", "asdf1234", "zxcvbnm1", "abcd1234",
            "abc12345", "abcdefgh", "iloveyou", "iloveyou1", "sunshine", "princess", "football", "baseball",
            "basketball", "superman", "batman123", "welcome1", "welcome123", "letmein1", "letmein123", "trustno1",
            "admin123", "administrator", "monkey123", "dragon123", "master123", "starwars", "whatever", "computer",
            "michael1", "jennifer", "charlie1", "shadow123", "football1", "changeme", "secret123", "hello123",
            "socialmedia", "socialmedia1"
        };

        public static string? Problem(string? password, string? username, string? email)
        {
            if (string.IsNullOrEmpty(password)) return null; // [Required] reports this
            var lower = password.ToLowerInvariant();

            if (Common.Contains(password)) return "That password is too common. Choose something harder to guess.";
            if (password.Distinct().Count() <= 2) return "Use more than one or two different characters.";

            var local = email?.Split('@')[0].ToLowerInvariant();
            if ((username?.Length >= 3 && lower.Contains(username.ToLowerInvariant())) ||
                (local?.Length >= 3 && lower.Contains(local)))
                return "Your password can't contain your username or email.";

            return null;
        }
    }
}
