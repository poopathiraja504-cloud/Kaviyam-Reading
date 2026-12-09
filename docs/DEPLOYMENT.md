# Deployment

## Install and verify

```powershell
npm install
npm run lint
npm run build
```

`dist` is the Firebase Hosting public directory.

## Firebase CLI

```powershell
firebase login
firebase use --add
firebase deploy --only hosting
firebase deploy --only firestore,storage,hosting
```

Do not run destructive Firebase commands. Review project selection before deployment.

## Hosting behavior

Unknown application routes are rewritten to `index.html`. The Vite build must remain under `dist`.

## Environment variables

Set `VITE_*` variables before `npm run build`. Firebase web configuration values are public; secrets belong only on an appropriately secured server.
