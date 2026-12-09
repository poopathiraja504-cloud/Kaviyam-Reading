# Cloudflare Turnstile setup

1. In Cloudflare Dashboard, open Turnstile and create a widget for the production Netlify hostname and any preview hostnames that need testing.
2. Select the managed challenge mode and copy the generated site key and secret key.
3. In Netlify site settings > Environment variables, set `VITE_TURNSTILE_SITE_KEY` to the public site key.
4. Set `TURNSTILE_SECRET_KEY` as a server-only Netlify variable. Never prefix it with `VITE_`, commit it, or expose it to client code.
5. Redeploy after changing variables. Verify the widget challenge and submit each protected form; requests are checked by the Netlify `verify-turnstile` function against Cloudflare Siteverify before the app proceeds.
6. Add the final deployed hostname to the widget's allowed hostnames and confirm challenge behavior on mobile.

If verification fails, confirm that the widget hostname matches the active site, the public and secret keys belong to the same widget, the server-only variable is available to Netlify Functions, and the token has not expired or already been used.
