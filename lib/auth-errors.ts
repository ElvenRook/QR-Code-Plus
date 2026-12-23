/** Maps raw Supabase auth errors to calm, human messages. Never shows raw provider text. */
export function friendlyAuthError(
  raw: string | undefined | null,
  context: "signin" | "signup" | "reset" = "signin",
): string {
  const message = (raw ?? "").toLowerCase();

  if (message.includes("invalid login credentials")) {
    return "That email and password don't match. Check them and try again.";
  }
  if (message.includes("email not confirmed")) {
    return "Confirm your email first — we sent you a link when you signed up.";
  }
  if (message.includes("already registered") || message.includes("already been registered")) {
    return "An account with that email already exists. Sign in instead.";
  }
  if (
    message.includes("rate limit") ||
    message.includes("too many") ||
    message.includes("security purposes") ||
    message.includes("only request this after")
  ) {
    return "Too many attempts in a short time. Wait a minute and try again.";
  }
  if (message.includes("password should be") || message.includes("password is too short")) {
    return "Use a stronger password — at least 8 characters.";
  }
  if (message.includes("unable to validate email") || message.includes("invalid email")) {
    return "That email address doesn't look right. Check it and try again.";
  }
  if (message.includes("signups not allowed") || message.includes("signup is disabled")) {
    return "New sign-ups are currently disabled. Please try again later.";
  }
  if (message.includes("failed to fetch") || message.includes("network") || message.includes("fetch")) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  if (context === "reset") {
    return "We couldn't update your password right now. Please try again.";
  }
  return "Something went wrong. Please try again.";
}

export const PASSWORD_MIN_LENGTH = 8;

export function validateNewPassword(password: string, confirm: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`;
  }
  if (password !== confirm) {
    return "Those passwords don't match. Type them both again.";
  }
  return null;
}
