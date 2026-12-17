import { useState } from "react";
import { optimizeCloudinaryUrl } from "../utils/cloudinary";
import { gradientFor } from "../utils/gradient";

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: number;
  className?: string;
  /** Circle instead of the default rounded square (used in chat). */
  round?: boolean;
}

export default function Avatar({
  src,
  name,
  size = 40,
  className = "",
  round = false,
}: AvatarProps) {
  const shape = round ? "rounded-full" : "rounded-avatar";
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size };

  if (src && !failed && !src.endsWith("/default-avatar.png")) {
    return (
      <img
        src={optimizeCloudinaryUrl(src, size * 2, size * 2)}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(true)}
        style={style}
        className={`shrink-0 ${shape} bg-surface-soft object-cover ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{ ...style, fontSize: Math.max(11, size * 0.42) }}
      className={`inline-flex shrink-0 select-none items-center justify-center ${shape} bg-gradient-to-br font-bold text-white ${gradientFor(name)} ${className}`}
    >
      {name.charAt(0).toUpperCase() || "?"}
    </span>
  );
}
