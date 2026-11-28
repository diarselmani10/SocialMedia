import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePreference } from "../hooks/useTheme";

const ORDER: ThemePreference[] = ["light", "dark", "system"];
const ICONS = { light: Sun, dark: Moon, system: Monitor };
const LABELS = {
  light: "Light theme",
  dark: "Dark theme",
  system: "System theme",
};

/** Cycles light → dark → system. */
export default function ThemeToggle({
  className = "",
}: {
  className?: string;
}) {
  const { preference, setTheme } = useTheme();
  const Icon = ICONS[preference];
  const next = ORDER[(ORDER.indexOf(preference) + 1) % ORDER.length];

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className={`icon-btn ${className}`}
      aria-label={`${LABELS[preference]} (switch to ${LABELS[next].toLowerCase()})`}
      title={LABELS[preference]}
    >
      <Icon size={19} strokeWidth={2} />
    </button>
  );
}
