import React, { useState } from "react";
import api from "../Api";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Check, Loader2 } from "lucide-react";
import { SignupSchema } from "../schemas/register";
import { apiErrorMessage } from "../utils/apiError";
import AuthShell from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";

type Field = "username" | "email" | "password";
type FieldErrors = Partial<Record<Field, string>>;

export default function Register() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isError, setIsError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const passwordLongEnough = password.length >= 8;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const result = SignupSchema.safeParse({ username, email, password });
    if (!result.success) {
      const errors: FieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as Field;
        errors[field] ??= issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setIsError(null);
    setIsSubmitting(true);
    try {
      await api.post("/auth/register", result.data);
      // The same reply comes back when the email already has an account (so the
      // form can't reveal who's registered); the login page explains both cases.
      navigate("/login", { state: { registeredEmail: result.data.email } });
    } catch (error) {
      setIsError(
        apiErrorMessage(error, "Registration failed. Please try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldError = (field: Field) =>
    fieldErrors[field] && (
      <p id={`${field}-error`} className="mt-1.5 text-sm text-critical">
        {fieldErrors[field]}
      </p>
    );

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-primary-deep hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {isError && (
          <p role="alert" className="alert-error">
            <AlertCircle size={18} className="mt-px shrink-0" />
            {isError}
          </p>
        )}

        <div>
          <label htmlFor="username" className="label">
            Username
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone">
              @
            </span>
            <input
              type="text"
              id="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input pl-8"
              placeholder="johndoe"
              aria-invalid={!!fieldErrors.username}
              aria-describedby={
                fieldErrors.username ? "username-error" : undefined
              }
            />
          </div>
          {fieldError("username")}
        </div>

        <div>
          <label htmlFor="email" className="label">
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
          {fieldError("email")}
        </div>

        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            aria-invalid={!!fieldErrors.password}
            aria-describedby={
              fieldErrors.password ? "password-error" : "password-hint"
            }
          />
          {fieldError("password") || (
            <p
              id="password-hint"
              className={`mt-1.5 flex items-center gap-1.5 text-sm transition-colors ${
                passwordLongEnough ? "text-success" : "text-stone"
              }`}
            >
              <Check size={15} /> At least 8 characters
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary h-11 w-full"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={18} className="animate-spin" /> Creating account…
            </>
          ) : (
            <>
              Create account <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
