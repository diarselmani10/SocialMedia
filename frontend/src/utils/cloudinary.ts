/**
 * Ask Cloudinary for a resized, auto-format/quality version of an image.
 * Non-Cloudinary URLs are returned unchanged.
 */
export function optimizeCloudinaryUrl(
  url: string,
  width: number,
  height?: number,
): string {
  if (!url?.includes("res.cloudinary.com") || !url.includes("/upload/"))
    return url;
  const size = height
    ? `w_${width},h_${height},c_fill,g_auto`
    : `w_${width},c_limit`;
  return url.replace("/upload/", `/upload/${size},f_auto,q_auto/`);
}
