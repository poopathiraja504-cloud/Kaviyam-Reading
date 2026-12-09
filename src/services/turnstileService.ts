export type TurnstileAction = "auth_login" | "auth_register" | "feedback_submit" | "admin_upload";

export async function verifyTurnstileToken(token: string, action: TurnstileAction) {
  let response: Response;
  try {
    response = await fetch("/.netlify/functions/verify-turnstile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action }),
    });
  } catch (error) {
    console.error("Turnstile verification request failed:", error);
    throw new Error("Turnstile verification service is unavailable.");
  }

  let result: { success?: boolean };
  try {
    result = await response.json() as { success?: boolean };
  } catch (error) {
    console.error("Turnstile returned an invalid response:", error);
    throw new Error("Turnstile verification service returned an invalid response.");
  }
  if (!response.ok || result.success !== true) {
    throw new Error("Turnstile verification failed");
  }
}
