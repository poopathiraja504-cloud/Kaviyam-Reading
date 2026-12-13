# Netlify deployment

## Configure environment variables

Add these in Netlify Site configuration > Environment variables for the deploy contexts that need them:

Client build configuration:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_VAPID_KEY`
- `VITE_TURNSTILE_SITE_KEY`

Vite embeds `VITE_` values during the build; they are not fetched dynamically by the deployed browser. Set them for the Production context (and Deploy Preview when needed), then trigger a new deploy. If required Firebase values are absent from the build, the app shows a configuration notice instead of failing during startup.

Server-only configuration:

- `TURNSTILE_SECRET_KEY`
- `TURNSTILE_ALLOWED_HOSTNAMES` (optional comma-separated exact hostnames configured on the Turnstile widget)
- `FIREBASE_SERVICE_ACCOUNT_JSON` (service-account JSON string used only by trusted admin-user and notification functions)
- `GEMINI_API_KEY` (if existing server AI features are enabled)

Never set the Turnstile secret or service-account JSON as a `VITE_` value. Do not commit `.env.local` or service-account files.

The Firebase web configuration must be from the `kaviyam-reading-b3e8e` web app. Generate the Web Push certificate in Firebase Console > Project settings > Cloud Messaging and put its public key in `VITE_FIREBASE_VAPID_KEY`.

## Build and deploy

Netlify reads `netlify.toml`. Build command is `npm run build`, publish directory is `dist`, and functions are in `netlify/functions`. The configuration keeps `/api/*` routes on the existing Express API function and rewrites other application routes to `index.html`.

Run locally:

```powershell
npm install
npm run lint
npm run build
npx netlify-cli dev
```

Production deployments can be triggered from the connected Git repository or with the Netlify CLI after linking the correct site. Review the deploy preview, function logs, redirects and environment-variable context before publishing.

## Notifications

The app registers browser FCM tokens under the signed-in user's `users/{uid}/fcmTokens` collection. The Netlify notification function sends only after verifying a Firebase ID token (including revocation status) and checking its `admin: true` custom claim. Configure `FIREBASE_SERVICE_ACCOUNT_JSON` in Netlify to enable the trusted admin functions; without it, they fail closed.
