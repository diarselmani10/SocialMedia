namespace backend.Helpers
{
    /// <summary>
    /// Checks a file's first bytes ("magic numbers") so a renamed non-image
    /// is rejected before upload, whatever its name or declared type says.
    /// </summary>
    public static class ImageSignature
    {
        public const int HeaderLength = 12;

        public static bool IsSupportedImage(ReadOnlySpan<byte> header)
        {
            // JPEG: FF D8 FF
            if (header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
                return true;

            // PNG: 89 50 4E 47 0D 0A 1A 0A
            if (header.Length >= 8 && header[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }))
                return true;

            // GIF: "GIF87a" or "GIF89a"
            if (header.Length >= 6 && header[..4].SequenceEqual("GIF8"u8) &&
                (header[4] == (byte)'7' || header[4] == (byte)'9') && header[5] == (byte)'a')
                return true;

            // WebP: "RIFF" .... "WEBP"
            if (header.Length >= 12 && header[..4].SequenceEqual("RIFF"u8) && header[8..12].SequenceEqual("WEBP"u8))
                return true;

            return false;
        }

        public static async Task<bool> IsSupportedImageAsync(Stream stream)
        {
            var buffer = new byte[HeaderLength];
            var read = 0;
            while (read < buffer.Length)
            {
                var n = await stream.ReadAsync(buffer.AsMemory(read));
                if (n == 0) break;
                read += n;
            }
            return IsSupportedImage(buffer.AsSpan(0, read));
        }
    }
}
