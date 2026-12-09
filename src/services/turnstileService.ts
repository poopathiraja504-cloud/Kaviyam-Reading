export type TurnstileAction = "auth_login" | "auth_register" | "feedback_submit" | "admin_upload";

export async function verifyTurnstileToken(token: string, action: TurnstileAction) {
  const response = await fetch("/.netlify/functions/verify-turnstile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, action }),
  });
  const result = await response.json() as { success?: boolean };
  if (!response.ok || result.success !== true) {
    throw new Error("Turnstile verification failed");
  }
}
