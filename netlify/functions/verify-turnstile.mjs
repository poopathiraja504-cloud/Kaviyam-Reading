const allowedActions = new Set([
  "auth_login",
  "auth_register",
  "auth_password_reset",
  "feedback_submit",
  "admin_upload",
]);

function getConfiguredHostnames() {
  const configured = Netlify.env.get("TURNSTILE_ALLOWED_HOSTNAMES") || "";
  const deploymentUrls = [
    Netlify.env.get("URL"),
    Netlify.env.get("DEPLOY_PRIME_URL"),
    Netlify.env.get("DEPLOY_URL"),
  ].filter(Boolean);

  return new Set([...configured.split(","), ...deploymentUrls]
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => {
      try {
        return new URL(value.includes("://") ? value : `https://${value}`).hostname.toLowerCase();
      } catch {
        return "";
      }
    })
    .filter(Boolean));
}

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

  let requestHostname;
  try {
    requestHostname = new URL(request.url).hostname.toLowerCase();
  } catch {
    return Response.json({ success: false, error: "Verification host is unavailable." }, { status: 400 });
  }
  const configuredHostnames = getConfiguredHostnames();
  if (configuredHostnames.size && !configuredHostnames.has(requestHostname)) {
    console.error("Turnstile request hostname is not in the configured deployment allowlist.");
    return Response.json({ success: false, error: "Verification host is not configured." }, { status: 403 });
  }

  const formData = new URLSearchParams({
    secret,
    response: token,
    idempotency_key: crypto.randomUUID(),
  });
  if (context.ip) formData.set("remoteip", context.ip);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const verification = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData,
      signal: controller.signal,
    });
    if (!verification.ok) {
      return Response.json({ success: false, error: "Verification service is unavailable." }, { status: 502 });
    }

    const result = await verification.json();
    const tokenHostname = typeof result.hostname === "string" ? result.hostname.toLowerCase() : "";
    const hostnameAllowed = tokenHostname === requestHostname
      && (!configuredHostnames.size || configuredHostnames.has(tokenHostname));
    const success = result.success === true && result.action === action && hostnameAllowed;
    if (!success) {
      console.warn("Turnstile token rejected:", {
        errorCodes: Array.isArray(result["error-codes"]) ? result["error-codes"] : [],
        actionMatches: result.action === action,
        hostnameMatches: hostnameAllowed,
      });
    }
    return Response.json({ success }, {
      status: success ? 200 : 400,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Turnstile verification request failed:", error);
    return Response.json({ success: false, error: "Verification service is unavailable." }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
};
