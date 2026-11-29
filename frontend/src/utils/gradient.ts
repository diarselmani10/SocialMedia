// Deterministic gradient per username, so people without a photo stay recognisable.
const GRADIENTS = [
  "from-[#1d7cf2] to-[#ff5a7a]",
  "from-[#00b4d8] to-[#1d4ed8]",
  "from-[#ff8a5c] to-[#ff5a7a]",
  "from-[#10b981] to-[#06b6d4]",
  "from-[#f59e0b] to-[#ef4444]",
  "from-[#f43f5e] to-[#fb923c]",
  "from-[#3b82f6] to-[#22d3ee]",
];

export function gradientFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length];
}
