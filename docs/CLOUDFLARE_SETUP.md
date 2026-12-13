# Cloudflare Turnstile setup

1. In Cloudflare Dashboard, open Turnstile and create a widget for the production Netlify hostname and any preview hostnames that need testing.
2. Select the managed challenge mode and copy the generated site key and secret key.
3. In Netlify site settings > Environment variables, set `VITE_TURNSTILE_SITE_KEY` to the public site key.
4. Set `TURNSTILE_SECRET_KEY` as a server-only Netlify variable. Never prefix it with `VITE_`, commit it, or expose it to client code.
5. Optionally set `TURNSTILE_ALLOWED_HOSTNAMES` to a comma-separated list of the exact hostnames configured on the Cloudflare widget. Netlify deployment hostnames are also checked when available. Do not include URL paths or invent hostnames. Add localhost only if it is explicitly enabled on the Cloudflare widget.
6. Redeploy after changing variables. The widget and server secret must belong to the same Cloudflare widget.
7. Login, registration, password reset, feedback, and admin upload each require a fresh widget token. The Netlify `verify-turnstile` function validates it using Cloudflare Siteverify, including its action and hostname, before the protected operation continues.

If verification fails, inspect the browser console for the Turnstile client error code. Confirm the active page hostname is in the widget's allowed hostnames, the public and secret keys belong to that same widget, the secret is available to Netlify Functions, the region setting matches the widget, and the token has not expired or already been used. The application does not bypass failed verification.
