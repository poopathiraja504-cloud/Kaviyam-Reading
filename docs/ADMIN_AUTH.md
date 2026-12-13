# Secure administrator authentication

The site uses the same `/login` page for all accounts. Firebase Authentication verifies credentials; the custom ID-token claim `admin: true` determines administrator access. The Firestore `users/{uid}.role` field is profile metadata only and is not an authorization source.

## Provision the designated administrator once

The only account this script can promote is `poopathiraja504@gmail.com`. It does not create accounts or handle passwords. If the account does not exist, create it in Firebase Console > Authentication, verify the email, and then run the script.

Use a trusted workstation or a protected CI runner with Firebase Admin SDK Application Default Credentials. Do not commit a service-account key or put it in a `VITE_` variable.

PowerShell with a service account file kept outside the repository:

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\secure\firebase-admin-service-account.json"
node scripts/provision-admin.mjs
Remove-Item Env:\GOOGLE_APPLICATION_CREDENTIALS
```

Alternatively, authenticate with Google Application Default Credentials before running the script. It uses `.firebaserc`'s default Firebase project unless `FIREBASE_PROJECT_ID` is set.

The script requires an existing, enabled, verified account; it preserves other existing custom claims and is safe to rerun. After provisioning, sign out and back in. The application forces an ID-token refresh on authentication, checks `claims.admin`, and sends admins to `/admin/dashboard`.

## Authorization

- `AdminRoute` checks the authenticated Firebase user and refreshed custom claim before rendering the existing admin panel.
- Firestore and Storage rules authorize privileged operations only when `request.auth.token.admin == true`.
- The Netlify notification endpoint verifies the Firebase ID token and its `admin` claim. No Firestore role field is consulted.
- Admin content writes remain subject to Firestore/Storage rules, including file type and size constraints.

Deploy rules with:

```powershell
firebase use kaviyam-reading-b3e8e
firebase deploy --only firestore:rules,storage
```

## Verification

Run the provisioning script and confirm its output says the claim is assigned or already present. The signed-in admin's browser receives a refreshed ID token before routing. Verify normal users receive no `admin` claim, direct `/admin/dashboard` access renders the access-denied state, Firestore/Storage admin writes fail for normal users, and the notification endpoint returns HTTP 403 for a valid non-admin ID token.
