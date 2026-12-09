# Firebase setup

## Project and web app

Use Firebase project `kaviyam-reading-b3e8e` and its registered web app. Configure the six Firebase web values as Netlify environment variables; the client reads no checked-in Firebase config file.

Enable:

- Authentication: Email/Password and Google; add the deployed domain under Authorized domains.
- Cloud Firestore: default database; deploy `firestore.rules` and `firestore.indexes.json`.
- Storage: deploy `storage.rules`.
- Cloud Messaging: create a Web Push certificate and set its public key as `VITE_FIREBASE_VAPID_KEY`.

The Firebase Web API key and app identifiers are public client configuration. Never put a Firebase Admin private key in a `VITE_` variable or client file.

## Bootstrap the first administrator

After creating and signing into the first Firebase Authentication user, copy that account's UID and set `users/{uid}.role` to `admin` in Firestore Console. Only admins can modify roles through the application.

## Collections

The application uses `users/{uid}` and per-user FCM tokens under `users/{uid}/fcmTokens/{tokenHash}`, plus `books`, `newsLinks`, `notifications`, `readingProgress`, `downloads`, and `feedback`. News links include source attribution and are publicly queryable only after publication. Book publication includes license/source attribution and separate read/download permissions.

## Deploy Firebase rules

```powershell
firebase use kaviyam-reading-b3e8e
firebase deploy --only firestore:rules,firestore:indexes,storage
```

Test owner-only profiles, reading progress, downloads, published book and news-link queries, unpublished content denial and admin-only uploads with Firebase Emulator Suite before production.
