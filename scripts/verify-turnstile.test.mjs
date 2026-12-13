import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

const env = new Map([
  ["TURNSTILE_SECRET_KEY", "test-server-secret"],
  ["TURNSTILE_ALLOWED_HOSTNAMES", ""],
  ["URL", ""],
  ["DEPLOY_PRIME_URL", ""],
  ["DEPLOY_URL", ""],
]);
globalThis.Netlify = { env: { get: (name) => env.get(name) } };

const { default: handler } = await import("../netlify/functions/verify-turnstile.mjs");
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  env.set("TURNSTILE_SECRET_KEY", "test-server-secret");
  env.set("TURNSTILE_ALLOWED_HOSTNAMES", "");
  env.set("URL", "");
  env.set("DEPLOY_PRIME_URL", "");
  env.set("DEPLOY_URL", "");
});

async function submit(payload, url = "https://reading.example/.netlify/functions/verify-turnstile") {
  const request = new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handler(request, { ip: "203.0.113.8" });
}

test("rejects a missing token before calling Cloudflare", async () => {
  globalThis.fetch = async () => { throw new Error("Siteverify must not be called"); };
  const response = await submit({ token: "", action: "auth_login" });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).success, false);
});

test("fails closed when the server secret is missing", async () => {
  env.set("TURNSTILE_SECRET_KEY", "");
  const response = await submit({ token: "token", action: "auth_login" });
  assert.equal(response.status, 503);
});

test("accepts only a successful token matching the action and request hostname", async () => {
  let sentBody;
  globalThis.fetch = async (_url, options) => {
    sentBody = new URLSearchParams(options.body);
    return Response.json({
      success: true,
      action: "auth_login",
      hostname: "reading.example",
    });
  };
  const response = await submit({ token: "single-use-token", action: "auth_login" });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).success, true);
  assert.equal(sentBody.get("response"), "single-use-token");
  assert.equal(sentBody.get("secret"), "test-server-secret");
  assert.ok(sentBody.get("idempotency_key"));
});

test("rejects tokens for another hostname or action", async () => {
  globalThis.fetch = async () => Response.json({
    success: true,
    action: "auth_register",
    hostname: "other.example",
  });
  const response = await submit({ token: "token", action: "auth_login" });
  assert.equal(response.status, 400);
});

test("enforces configured hostnames for deployment requests", async () => {
  env.set("TURNSTILE_ALLOWED_HOSTNAMES", "reading.example,preview.reading.example");
  globalThis.fetch = async () => Response.json({
    success: true,
    action: "auth_login",
    hostname: "reading.example",
  });
  const response = await submit({ token: "token", action: "auth_login" }, "https://unlisted.example/.netlify/functions/verify-turnstile");
  assert.equal(response.status, 403);
});

test("rejects Cloudflare-declared invalid or reused tokens", async () => {
  globalThis.fetch = async () => Response.json({
    success: false,
    "error-codes": ["timeout-or-duplicate"],
  });
  const response = await submit({ token: "expired-or-reused", action: "auth_login" });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).success, false);
});

test("returns service unavailable for network failures", async () => {
  globalThis.fetch = async () => { throw new Error("mock network failure"); };
  const response = await submit({ token: "token", action: "auth_login" });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).success, false);
});
