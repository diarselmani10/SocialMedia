using System.Text.RegularExpressions;

namespace backend.Helpers
{
    /// <summary>
    /// Hashtag rules shared by trending and tag search: '#' followed by 1-50 letters,
    /// digits or underscores (at least one letter), not preceded by a word character.
    /// The frontend's RichText component uses the same rule.
    /// </summary>
    public static partial class Hashtags
    {
        [GeneratedRegex(@"(?<![\p{L}\p{N}_])#([\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*)")]
        private static partial Regex TagPattern();

        [GeneratedRegex(@"^[\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*$")]
        private static partial Regex ValidTag();

        public const int MaxLength = 50;

        /// <summary>Distinct tags in the text, in their original casing (first occurrence wins).</summary>
        public static List<string> Extract(string? content)
        {
            if (string.IsNullOrEmpty(content)) return new List<string>();

            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var tags = new List<string>();
            foreach (Match match in TagPattern().Matches(content))
            {
                var tag = match.Groups[1].Value;
                if (tag.Length > MaxLength) continue;
                if (seen.Add(tag)) tags.Add(tag);
            }
            return tags;
        }

        public static bool IsValid(string? tag) =>
            !string.IsNullOrEmpty(tag) && tag.Length <= MaxLength && ValidTag().IsMatch(tag);

        public static bool ContainsTag(string? content, string tag) =>
            Extract(content).Any(t => string.Equals(t, tag, StringComparison.OrdinalIgnoreCase));
    }
}
