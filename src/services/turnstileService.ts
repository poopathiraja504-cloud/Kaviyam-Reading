export type TurnstileAction =
  | "auth_login"
  | "auth_register"
  | "auth_password_reset"
  | "feedback_submit"
  | "admin_upload";

export class TurnstileVerificationError extends Error {
  constructor(
    message: string,
    readonly kind: "network" | "unavailable" | "rejected",
  ) {
    super(message);
    this.name = "TurnstileVerificationError";
  }
}

export async function verifyTurnstileToken(token: string, action: TurnstileAction) {
  if (!token.trim()) throw new TurnstileVerificationError("A verification token is required.", "rejected");
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10000);
  let response: Response;
  try {
    response = await fetch("/.netlify/functions/verify-turnstile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action }),
      signal: controller.signal,
    });
  } catch (error) {
    console.error("Turnstile verification request failed:", error);
    throw new TurnstileVerificationError(
      controller.signal.aborted ? "Turnstile verification timed out." : "Turnstile verification network error.",
      controller.signal.aborted ? "unavailable" : "network",
    );
  } finally {
    window.clearTimeout(timeout);
  }

  let result: { success?: boolean };
  try {
    result = await response.json() as { success?: boolean };
  } catch (error) {
    console.error("Turnstile returned an invalid response:", error);
    throw new TurnstileVerificationError("Turnstile verification returned an invalid response.", "unavailable");
  }
  if (response.status === 502 || response.status === 503 || response.status >= 500) {
    throw new TurnstileVerificationError("Turnstile verification service is unavailable.", "unavailable");
  }
  if (!response.ok || result.success !== true) {
    throw new TurnstileVerificationError("Turnstile verification failed.", "rejected");
  }
}
