/** Share a link with the system share sheet on phones, or copy it on desktop. */
export async function shareLink(
  url: string,
  title: string,
): Promise<"shared" | "copied" | "failed"> {
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  if (isTouch && navigator.share) {
    try {
      await navigator.share({ url, title });
      return "shared";
    } catch {
      // cancelled — fall through to copying
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}

export const postUrl = (id: number) => `${window.location.origin}/post/${id}`;
