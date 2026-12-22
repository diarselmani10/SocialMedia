namespace backend.Security
{
    public interface IImageUrlPolicy
    {
        /// <summary>True for empty values and for images hosted where the app uploads them.</summary>
        bool IsAllowed(string? url);
    }

    /// <summary>
    /// Only images from your own Cloudinary account (plus any extra prefixes in
    /// Images:AllowedPrefixes) can be used for posts and profile photos. An outside
    /// address would let its owner see every viewer's IP address and skip upload checks.
    /// </summary>
    public class ImageUrlPolicy : IImageUrlPolicy
    {
        private readonly string[] _prefixes;

        public ImageUrlPolicy(IConfiguration config)
        {
            var prefixes = config.GetSection("Images:AllowedPrefixes").Get<string[]>()?.ToList() ?? new List<string>();
            var cloud = config["Cloudinary:CloudName"];
            if (!string.IsNullOrWhiteSpace(cloud) && !cloud.Contains("PLACEHOLDER", StringComparison.OrdinalIgnoreCase))
                prefixes.Add($"https://res.cloudinary.com/{cloud}/");
            // A prefix must end with "/" so "res.cloudinary.com.evil.example" can't match.
            _prefixes = prefixes.Where(p => !string.IsNullOrWhiteSpace(p))
                .Select(p => p.EndsWith('/') ? p : p + "/").ToArray();
        }

        public bool IsAllowed(string? url)
        {
            if (string.IsNullOrWhiteSpace(url)) return true;
            if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp))
                return false;
            // Browsers resolve "..", "%2e%2e" and "\\" before loading, which could step out of
            // your Cloudinary folder into someone else's. Real upload addresses never have them.
            if (url.Contains('\\') || Uri.UnescapeDataString(url).Split('/', '\\').Any(part => part is "." or ".."))
                return false;
            return _prefixes.Any(p => url.StartsWith(p, StringComparison.OrdinalIgnoreCase));
        }
    }
}
