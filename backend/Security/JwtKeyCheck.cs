using System.Text;

namespace backend.Security
{
    /// <summary>
    /// Refuses signing keys anyone could know: missing, the placeholder from
    /// appsettings.json, or too short to resist guessing. With such a key,
    /// anyone can mint a valid login for any user.
    /// </summary>
    public static class JwtKeyCheck
    {
        public const int MinimumBytes = 32;

        public static string? Problem(string? key)
        {
            if (string.IsNullOrWhiteSpace(key)) return "it is not set";
            if (key.Contains("PLACEHOLDER", StringComparison.OrdinalIgnoreCase)) return "it is the placeholder from the public code";
            if (Encoding.UTF8.GetByteCount(key) < MinimumBytes) return $"it is shorter than {MinimumBytes} characters";
            return null;
        }
    }
}
