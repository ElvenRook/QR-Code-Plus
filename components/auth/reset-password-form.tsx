"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass, labelClass } from "@/components/ui/styles";
import { createClient } from "@/lib/supabase-browser";
import {
  friendlyAuthError,
  PASSWORD_MIN_LENGTH,
  validateNewPassword,
} from "@/lib/auth-errors";

/** Set a new password after arriving from a recovery link (the user is signed in). */
export function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const problem = validateNewPassword(password, confirm);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        const message = (updateError.message ?? "").toLowerCase();
        if (message.includes("session") && message.includes("missing")) {
          setError("Your reset session has expired. Request a new reset link and try again.");
        } else {
          setError(friendlyAuthError(updateError.message, "reset"));
        }
        return;
      }
      setDone(true);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ok-soft text-ok">
          <CheckCircle2 size={22} aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">Password updated</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          You&apos;re signed in with your new password. Head to your workspace to manage your QR
          codes.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-paper transition-colors hover:bg-ink-soft"
        >
          Go to my workspace
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Choose a new password</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Pick something you haven&apos;t used before. It needs at least {PASSWORD_MIN_LENGTH}{" "}
        characters.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="new-password" className={labelClass}>
            New password
          </label>
          <div className="relative mt-2">
            <input
              id="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={PASSWORD_MIN_LENGTH}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby={error ? "reset-error" : undefined}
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
        </div>

        <div>
          <label htmlFor="confirm-password" className={labelClass}>
            Confirm new password
          </label>
          <input
            id="confirm-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            aria-describedby={error ? "reset-error" : undefined}
            className={`${inputClass} mt-2`}
          />
        </div>

        {error ? (
          <p
            id="reset-error"
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-sm leading-5 text-danger"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              {error}
              {error.includes("expired") ? (
                <>
                  {" "}
                  <Link href="/forgot-password" className="font-medium underline">
                    Request a new link
                  </Link>
                </>
              ) : null}
            </span>
          </p>
        ) : null}

        <Button type="submit" size="lg" disabled={busy} className="w-full">
          {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}
          {busy ? "Updating password…" : "Update password"}
        </Button>
      </form>
    </div>
  );
}
