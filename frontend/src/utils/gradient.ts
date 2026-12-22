// Deterministic colour per username, so people without a photo stay recognisable.
// Deep, muted tones that sit well next to the black bar.
const GRADIENTS = [
  "from-[#1e40af] to-[#1e3a8a]",
  "from-[#0f766e] to-[#115e59]",
  "from-[#0047ff] to-[#0036c4]",
  "from-[#9f1239] to-[#881337]",
  "from-[#3f6212] to-[#365314]",
  "from-[#44474f] to-[#2c2e34]",
  "from-[#9a3412] to-[#7c2d12]",
];

export function gradientFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length];
}
