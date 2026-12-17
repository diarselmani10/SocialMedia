import type { ReactNode } from "react";
import { Heart, MessageCircle } from "lucide-react";
import { LogoMark, Wordmark } from "./Logo";
import ThemeToggle from "./ThemeToggle";

/** Split-screen layout shared by Login and Register. */
export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel (desktop only) */}
      <aside className="relative hidden overflow-hidden bg-bar p-12 text-white lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:48px_48px]"
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-2.5">
          <LogoMark />
          <Wordmark light />
        </div>

        <div className="relative my-auto max-w-md">
          <h2 className="text-5xl font-bold leading-[1.05] tracking-[-0.03em] text-white">
            Your people,
            <br />
            <span className="text-[#93c5fd]">in real time.</span>
          </h2>
          <p className="mt-5 text-lg text-bar-text">
            Share posts, follow friends and chat instantly, all in one calm,
            fast place.
          </p>

          {/* Decorative preview card */}
          <div
            className="mt-12 w-80 rounded-lg border border-bar-line bg-bar-soft p-4"
            aria-hidden="true"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-avatar bg-[#1e40af]" />
              <div>
                <div className="text-sm font-semibold">maya.lens</div>
                <div className="text-xs text-bar-text">2 minutes ago</div>
              </div>
            </div>
            <p className="mt-3 text-sm text-white/85">
              First light over the harbour this morning.
            </p>
            <div className="mt-3 h-24 rounded bg-[#22304b]" />
            <div className="mt-3 flex gap-4 text-xs text-bar-text">
              <span className="flex items-center gap-1">
                <Heart size={14} className="fill-[#fb7185] text-[#fb7185]" />{" "}
                128
              </span>
              <span className="flex items-center gap-1">
                <MessageCircle size={14} /> 24
              </span>
            </div>
          </div>
        </div>

        <p className="relative text-sm text-bar-text">
          © {new Date().getFullYear()} socialmedia
        </p>
      </aside>

      {/* Form */}
      <main className="relative flex flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:invisible">
            <LogoMark />
            <Wordmark />
          </div>
          <ThemeToggle />
        </div>

        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-steel">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-8 text-center text-sm text-steel">{footer}</div>
        </div>
      </main>
    </div>
  );
}
