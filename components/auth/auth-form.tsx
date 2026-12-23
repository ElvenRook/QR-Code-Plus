"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  MailCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass, labelClass } from "@/components/ui/styles";
import { createClient } from "@/lib/supabase-browser";
import {
  friendlyAuthError,
  PASSWORD_MIN_LENGTH,
  validateNewPassword,
} from "@/lib/auth-errors";
import { safeRedirectPath } from "@/lib/url";

type Mode = "signin" | "signup";

interface AuthFormProps {
  initialMode: Mode;
  next: string;
  linkError?: boolean;
  sessionExpired?: boolean;
}

export function AuthForm({
  initialMode,
  next,
  linkError = false,
  sessionExpired = false,
}: AuthFormProps) {
  const router = useRouter();
  const safeNext = safeRedirectPath(next, "/dashboard");

  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [resending, setResending] = useState(false);

  function switchMode(nextMode: Mode) {
    if (busy || nextMode === mode) return;
    setMode(nextMode);
    setError("");
    setNotice("");
    setPassword("");
    setConfirm("");
    setShowPassword(false);
  }

  function callbackUrl(): string {
    return `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
  }

  async function handleSignIn() {
    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (signInError) {
      setError(friendlyAuthError(signInError.message, "signin"));
      return;
    }
    router.replace(safeNext);
    router.refresh();
  }

  async function handleSignUp() {
    const passwordProblem = validateNewPassword(password, confirm);
    if (passwordProblem) {
      setError(passwordProblem);
      return;
    }
    const supabase = createClient();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: callbackUrl() },
    });
    if (signUpError) {
      setError(friendlyAuthError(signUpError.message, "signup"));
      return;
    }
    if (data.session) {
      // Email confirmation is disabled on this Supabase project — signed in immediately.
      router.replace(safeNext);
      router.refresh();
      return;
    }
    setAwaitingConfirmation(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (mode === "signin") await handleSignIn();
      else await handleSignUp();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (resending || !email.trim()) return;
    setResending(true);
    setError("");
    setNotice("");
    try {
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: callbackUrl() },
      });
      if (resendError) setError(friendlyAuthError(resendError.message, "signup"));
      else setNotice("A new confirmation link is on its way.");
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setResending(false);
    }
  }

  if (awaitingConfirmation) {
    return (
      <div className="rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ok-soft text-ok">
          <MailCheck size={22} aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">
          Check your inbox
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          We sent a confirmation link to <span className="font-medium text-ink">{email.trim()}</span>.
          Open it to finish creating your account and start building your QR library.
        </p>

        {notice ? (
          <p
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl bg-ok-soft px-3 py-2.5 text-sm text-ok"
          >
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {notice}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-danger"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col gap-2.5">
          <Button variant="secondary" onClick={handleResend} disabled={resending}>
            {resending ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : null}
            {resending ? "Sending…" : "Resend confirmation email"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setAwaitingConfirmation(false);
              setNotice("");
              setError("");
              setMode("signin");
              setPassword("");
              setConfirm("");
            }}
          >
            Back to sign in
          </Button>
        </div>
        <p className="mt-4 text-xs leading-5 text-muted">
          Already confirmed? Sign in with your email and password. Links expire after a while, so
          resend if yours has stopped working.
        </p>
      </div>
    );
  }

  const passwordErrorId = error ? "auth-error" : undefined;

  return (
    <div className="rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
        {mode === "signin" ? "Welcome back" : "Create your account"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        {mode === "signin"
          ? "Sign in to manage your QR codes, destinations and scans."
          : "Free to start. Build your first dynamic QR code in under a minute."}
      </p>

      <div
        role="group"
        aria-label="Choose sign in or create account"
        className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-line bg-paper p-1"
      >
        <button
          type="button"
          aria-pressed={mode === "signin"}
          onClick={() => switchMode("signin")}
          className={`h-10 rounded-lg text-sm font-medium transition-colors ${
            mode === "signin" ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          aria-pressed={mode === "signup"}
          onClick={() => switchMode("signup")}
          className={`h-10 rounded-lg text-sm font-medium transition-colors ${
            mode === "signup" ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"
          }`}
        >
          Create account
        </button>
      </div>

      {linkError ? (
        <p className="mt-5 flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm leading-5 text-warn">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          That link is invalid or has expired. Sign in below, or request a fresh link.
        </p>
      ) : null}
      {sessionExpired ? (
        <p
          role="status"
          className="mt-5 flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm leading-5 text-warn"
        >
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          Your session expired for security. Sign in again to get back to your workspace.
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate={false}>
        <div>
          <label htmlFor="auth-email" className={labelClass}>
            Email
          </label>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className={`${inputClass} mt-2`}
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="auth-password" className={labelClass}>
              Password
            </label>
            {mode === "signin" ? (
              <Link
                href="/forgot-password"
                className="rounded text-[13px] font-medium text-accent hover:underline"
              >
                Forgot password?
              </Link>
            ) : null}
          </div>
          <div className="relative mt-2">
            <input
              id="auth-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
              minLength={mode === "signup" ? PASSWORD_MIN_LENGTH : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby={
                passwordErrorId ?? (mode === "signup" ? "auth-password-hint" : undefined)
              }
              className={`${inputClass} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/[.06] hover:text-ink"
            >
              {showPassword ? (
                <EyeOff size={17} aria-hidden="true" />
              ) : (
                <Eye size={17} aria-hidden="true" />
              )}
            </button>
          </div>
          {mode === "signup" ? (
            <p id="auth-password-hint" className="mt-2 text-[13px] text-muted">
              At least {PASSWORD_MIN_LENGTH} characters.
            </p>
          ) : null}
        </div>

        {mode === "signup" ? (
          <div>
            <label htmlFor="auth-confirm" className={labelClass}>
              Confirm password
            </label>
            <input
              id="auth-confirm"
              name="confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={PASSWORD_MIN_LENGTH}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              aria-describedby={passwordErrorId}
              className={`${inputClass} mt-2`}
            />
          </div>
        ) : null}

        {error ? (
          <p
            id="auth-error"
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-sm leading-5 text-danger"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" disabled={busy} className="w-full">
          {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}
          {busy
            ? mode === "signin"
              ? "Signing in…"
              : "Creating account…"
            : mode === "signin"
              ? "Sign in"
              : "Create account"}
          {!busy ? <ArrowRight size={16} aria-hidden="true" /> : null}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        {mode === "signin" ? (
          <>
            New to QR Studio?{" "}
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className="rounded font-medium text-accent hover:underline"
            >
              Create a free account
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className="rounded font-medium text-accent hover:underline"
            >
              Sign in
            </button>
          </>
        )}
      </p>
    </div>
  );
}
