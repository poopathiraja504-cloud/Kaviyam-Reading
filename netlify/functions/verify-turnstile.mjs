const allowedActions = new Set([
  "auth_login",
  "auth_register",
  "feedback_submit",
  "admin_upload",
]);

export default async (request, context) => {
  if (request.method !== "POST") {
    return Response.json({ success: false, error: "Method not allowed" }, { status: 405 });
  }

  const secret = Netlify.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) {
    console.error("TURNSTILE_SECRET_KEY is not configured in Netlify.");
    return Response.json({ success: false, error: "Verification is not configured." }, { status: 503 });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ success: false, error: "Invalid request." }, { status: 400 });
  }

  const token = typeof payload?.token === "string" ? payload.token.trim() : "";
  const action = typeof payload?.action === "string" ? payload.action : "";
  if (!token || token.length > 2048 || !allowedActions.has(action)) {
    return Response.json({ success: false, error: "Invalid verification request." }, { status: 400 });
  }

  const formData = new URLSearchParams({ secret, response: token });
  if (context.ip) formData.set("remoteip", context.ip);

  try {
    const verification = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData,
    });
    if (!verification.ok) {
      return Response.json({ success: false, error: "Verification service is unavailable." }, { status: 502 });
    }

    const result = await verification.json();
    const success = result.success === true && result.action === action;
    return Response.json({ success }, { status: success ? 200 : 400 });
  } catch (error) {
    console.error("Turnstile verification request failed:", error);
    return Response.json({ success: false, error: "Verification service is unavailable." }, { status: 502 });
  }
};
