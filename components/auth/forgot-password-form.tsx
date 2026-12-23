"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Info, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass, labelClass } from "@/components/ui/styles";
import { createClient } from "@/lib/supabase-browser";
import { friendlyAuthError } from "@/lib/auth-errors";

/** Requests a password-reset email. Always shows a neutral success state. */
export function ForgotPasswordForm({ expired = false }: { expired?: boolean }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
      });
      const message = (resetError?.message ?? "").toLowerCase();
      const isRateLimit =
        message.includes("rate limit") ||
        message.includes("security purposes") ||
        message.includes("too many") ||
        message.includes("only request this after");
      const isNetwork = message.includes("fetch") || message.includes("network");

      if (resetError && (isRateLimit || isNetwork)) {
        setError(friendlyAuthError(resetError.message, "reset"));
        return;
      }
      // Any other response is shown as success so we never reveal whether an email exists.
      setSent(true);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ok-soft text-ok">
          <MailCheck size={22} aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">Check your inbox</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          If an account exists for{" "}
          <span className="font-medium text-ink">{email.trim()}</span>, we&apos;ve sent a link to
          reset your password. It usually arrives within a minute.
        </p>
        <p className="mt-3 text-sm leading-6 text-muted">
          Didn&apos;t get it? Check spam, or{" "}
          <button
            type="button"
            onClick={() => setSent(false)}
            className="rounded font-medium text-accent hover:underline"
          >
            try a different email address
          </button>
          .
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-paper"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Reset your password</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Enter the email address you signed up with and we&apos;ll send you a secure link to choose
        a new password.
      </p>

      {expired ? (
        <p className="mt-5 flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm leading-5 text-warn">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          Your reset link has expired or was already used. Request a fresh one below.
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="reset-email" className={labelClass}>
            Email
          </label>
          <input
            id="reset-email"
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

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-sm leading-5 text-danger"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" disabled={busy} className="w-full">
          {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}
          {busy ? "Sending…" : "Send reset link"}
        </Button>
      </form>

      <Link
        href="/login"
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium text-ink-soft hover:text-ink"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Back to sign in
      </Link>
    </div>
  );
}
