import type { ReactNode } from "react";
import { Heart, MessageCircle } from "lucide-react";
import { LogoMark } from "./Logo";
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
      <aside className="relative hidden overflow-hidden bg-[#071a33] p-12 text-white lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
        >
          <div className="animate-drift absolute -left-24 -top-24 h-[28rem] w-[28rem] rounded-full bg-[#1d7cf2] opacity-70 blur-3xl" />
          <div
            className="animate-drift absolute -bottom-32 right-[-6rem] h-[30rem] w-[30rem] rounded-full bg-[#ff5a7a] opacity-45 blur-3xl"
            style={{ animationDelay: "-6s" }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:22px_22px]" />
        </div>

        <div className="relative flex items-center gap-2.5 font-display text-xl font-extrabold tracking-[-0.03em]">
          <LogoMark />
          SocialMedia
        </div>

        <div className="relative my-auto max-w-md">
          <h2 className="font-display text-6xl font-extrabold leading-[0.98] tracking-[-0.035em] text-white">
            Your people,
            <br />
            <span className="bg-gradient-to-r from-[#9fd2ff] to-[#ffffff] bg-clip-text text-transparent">
              in real time.
            </span>
          </h2>
          <p className="mt-5 text-lg text-white/70">
            Share moments, follow friends and chat instantly — all in one calm,
            fast place.
          </p>

          {/* Decorative preview cards */}
          <div className="relative mt-12 h-56" aria-hidden="true">
            <div className="animate-float absolute left-0 top-0 w-72 rounded-2xl border border-white/15 bg-white/10 p-4 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#4aa8ff] to-[#ff8fa3]" />
                <div>
                  <div className="text-sm font-bold">maya.lens</div>
                  <div className="text-xs text-white/60">
                    shared a photo 2m ago
                  </div>
                </div>
              </div>
              <div className="mt-3 h-20 rounded-xl bg-gradient-to-br from-[#1d7cf2]/70 via-[#38bdf8]/50 to-[#ff8a5c]/60" />
              <div className="mt-3 flex gap-4 text-xs text-white/80">
                <span className="flex items-center gap-1">
                  <Heart size={14} className="fill-[#ff5a7a] text-[#ff5a7a]" />{" "}
                  128
                </span>
                <span className="flex items-center gap-1">
                  <MessageCircle size={14} /> 24
                </span>
              </div>
            </div>
            <div
              className="animate-float absolute right-2 top-28 w-60 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 shadow-2xl backdrop-blur-xl"
              style={{ animationDelay: "-3.5s" }}
            >
              <div className="text-xs text-white/60">New message</div>
              <div className="mt-1 text-sm font-semibold">
                “Coffee later? ☕”
              </div>
            </div>
          </div>
        </div>

        <p className="relative text-sm text-white/50">
          © {new Date().getFullYear()} SocialMedia
        </p>
      </aside>

      {/* Form */}
      <main className="relative flex flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-display text-xl font-extrabold tracking-[-0.03em] text-ink-deep lg:invisible">
            <LogoMark />
            SocialMedia
          </div>
          <ThemeToggle />
        </div>

        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-2 text-steel">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-8 text-center text-sm text-steel">{footer}</div>
        </div>
      </main>
    </div>
  );
}
