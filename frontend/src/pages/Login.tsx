import React, { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";

function loadGoogleScript(): Promise<boolean> {
  if (window.google?.accounts?.id) return Promise.resolve(true);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => reject(new Error("Google sign-in script failed"));
    document.head.appendChild(script);
  });
}
import api from "../Api";
import { useAuth } from "../context/useAuth";
import { useNavigate, Link, useLocation } from "react-router-dom";
import axios from "axios";
import { LoginSchema } from "../schemas/login";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import AuthShell from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";

type FieldErrors = Partial<Record<"email" | "password", string>>;

// Minimal typing for the Google Identity Services script loaded in index.html.
interface GoogleIdentity {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: { credential: string }) => void;
      }): void;
      renderButton(
        element: HTMLElement,
        options: Record<string, unknown>,
      ): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

export default function Login() {
  const location = useLocation();
  // Set when coming from the sign-up form.
  const registeredEmail = (
    location.state as { registeredEmail?: string } | null
  )?.registeredEmail;
  const [email, setEmail] = useState(registeredEmail ?? "");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const { login } = useAuth();
  const [isError, setIsError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const navigate = useNavigate();

  const handleGoogleResponse = async (response: { credential: string }) => {
    try {
      setPending(true);
      const res = await api.post("/auth/google", {
        idToken: response.credential,
      });
      login(res.data.accessToken);
      setPending(false);
      navigate("/");
    } catch (error) {
      console.error("Google login failed:", error);
      if (axios.isAxiosError(error)) {
        setIsError(
          error.response?.data?.error ??
            "Google sign-in failed. Please try again.",
        );
      } else {
        setIsError("Google sign-in failed. Please try again.");
      }
      setPending(false);
    }
  };

  // Google's sign-in script is only needed here, so it is loaded on this page
  // (once, cached by React Query) instead of on every page of the app.
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const { data: googleReady = false } = useQuery({
    queryKey: ["googleSignInScript"],
    queryFn: loadGoogleScript,
    enabled: !!googleClientId,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });

  // Render Google's button into the div once the script is ready.
  const googleButtonRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el || !googleReady || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: handleGoogleResponse,
      });
      window.google.accounts.id.renderButton(el, {
        theme:
          document.documentElement.dataset.theme === "dark"
            ? "filled_black"
            : "outline",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        // Match the form fields below (Google caps the width at 400px).
        width: Math.min(Math.max(el.offsetWidth, 200), 400),
      });
    },
    // handleGoogleResponse only uses state setters and navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [googleReady, googleClientId],
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const result = LoginSchema.safeParse({ email, password });
    if (!result.success) {
      const errors: FieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof FieldErrors;
        errors[field] ??= issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setIsError(null);

    try {
      setPending(true);
      const response = await api.post("/auth/login", result.data);
      login(response.data.accessToken);
      navigate("/");
    } catch (error) {
      console.error("Login failed:", error);
      if (axios.isAxiosError(error)) {
        setIsError(
          error.response?.data?.error ?? "Login failed. Please try again.",
        );
      } else {
        setIsError("Login failed. Please try again.");
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to catch up with your friends."
      footer={
        <>
          New here?{" "}
          <Link
            to="/register"
            className="font-semibold text-primary-deep hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      {/* color-scheme: light stops the browser painting a white box behind
          Google's button frame when the page is in dark mode. */}
      <div
        ref={googleButtonRef}
        className="flex min-h-11 justify-center"
        style={{ colorScheme: "light" }}
      />

      <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-charcoal">
        <div className="h-px flex-1 bg-hairline" />
        or with email
        <div className="h-px flex-1 bg-hairline" />
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {registeredEmail && !isError && (
          <p
            role="status"
            className="rounded-md bg-primary-soft px-3.5 py-2.5 text-sm text-ink"
          >
            <strong className="font-semibold">You're signed up.</strong> Log in
            to continue. If you already had an account with this email, log in
            with that account's password.
          </p>
        )}
        {isError && (
          <p role="alert" className="alert-error">
            <AlertCircle size={18} className="mt-px shrink-0" />
            {isError}
          </p>
        )}

        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input
            type="email"
            id="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input"
            placeholder="name@example.com"
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
          />
          {fieldErrors.email && (
            <p id="email-error" className="mt-1.5 text-sm text-critical">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="password">
            Password
          </label>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            aria-invalid={!!fieldErrors.password}
            aria-describedby={
              fieldErrors.password ? "password-error" : undefined
            }
          />
          {fieldErrors.password && (
            <p id="password-error" className="mt-1.5 text-sm text-critical">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="btn-primary h-11 w-full"
          disabled={pending}
        >
          {pending ? (
            <>
              <Loader2 size={18} className="animate-spin" /> Logging in…
            </>
          ) : (
            <>
              Log in <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
