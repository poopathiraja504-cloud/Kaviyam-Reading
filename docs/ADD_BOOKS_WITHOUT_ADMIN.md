# Adding Authorized Books Without an Admin Dashboard

You do **not** need an Admin Dashboard to add new authorized free or premium books to **TAMIL DIGITAL WORLD / Kaviyam Reading**, and you do **not** need to manually enter Date or Time in Firebase Console.

> Security reminder: Normal signed-in users cannot upload or publish books. `firestore.rules` restricts writes to the `books` collection to trusted backend/Admin credentials only. Never put `FIREBASE_SERVICE_ACCOUNT_JSON`, `RAZORPAY_KEY_SECRET`, or `RAZORPAY_WEBHOOK_SECRET` inside any `VITE_` variable or frontend file.

## Option 1: Use `scripts/add-book.mjs` (Automatic `serverTimestamp()`)

Create a JSON file (for example `my-book.json`) with verified rights, cover image URL/path, PDF URL/Storage path, and exact data types:

```json
{
  "title": "நூலின் தமிழ் தலைப்பு",
  "author": "ஆசிரியர் பெயர்",
  "category": "tamil-literature",
  "description": "சுருக்கமான தமிழ் விளக்கம்.",
  "coverUrl": "/covers/thirukkural.svg",
  "pdfUrl": "",
  "pdfStoragePath": "",
  "price": 0,
  "isFree": true,
  "isPublished": true,
  "licenseType": "public_domain",
  "licenseInformation": "Public domain original Tamil text.",
  "sourceName": "Project Madurai",
  "sourceUrl": "https://www.projectmadurai.org/",
  "language": "ta",
  "featured": false,
  "tags": ["திருக்குறள்", "செவ்வியல்"]
}
```

### Valid `category` IDs (12 categories)

- `tamil-literature` (தமிழ் இலக்கியம்)
- `sangam-literature` (சங்க இலக்கியம்)
- `history` (வரலாற்றுப் புத்தகங்கள்)
- `tamil-novels` (தமிழ் நாவல்கள்)
- `short-stories` (சிறுகதைகள்)
- `poetry` (கவிதைகள்)
- `children` (குழந்தைகள் புத்தகங்கள்)
- `science` (அறிவியல் புத்தகங்கள்)
- `biography` (சுயசரிதைகள்)
- `spiritual` (ஆன்மீகப் புத்தகங்கள்)
- `education` (கல்விப் புத்தகங்கள்)
- `general-knowledge` (பொது அறிவு)

### Strict Firestore Data Types Enforced

| Field | Firestore Type | Notes |
| --- | --- | --- |
| `title` | `string` | Required |
| `author` | `string` | Required |
| `category` | `string` | One of the 12 IDs above |
| `description` | `string` | Required |
| `coverUrl` | `string` | Local `/covers/...` or verified HTTPS URL |
| `pdfUrl` | `string` | `""` if PDF is pending verification or stored in Firebase Storage |
| `price` | `number` | `0` for free books; positive finite number for authorized paid books |
| `isFree` | `boolean` | `true` for free, `false` for paid |
| `isPublished` | `boolean` | `true` to display on site |
| `createdAt` | `timestamp` | Automatically set via `serverTimestamp()` — never enter manually! |

### Dry-run Validation (No credentials needed)

```powershell
node scripts/add-book.mjs --file my-book.json --dry-run
```

### Write to Firestore (Uses Admin SDK on your machine)

```powershell
$env:FIREBASE_SERVICE_ACCOUNT_JSON = Get-Content -Raw path\to\service-account.json
node scripts/add-book.mjs --file my-book.json
```

To add a book under a specific document ID without overwriting an existing document:

```powershell
node scripts/add-book.mjs --file my-book.json --id my-unique-book-id
```

The script refuses to overwrite an existing book ID so `createdAt` and existing book data are always protected.

## Option 2: Adding an Authorized Premium Book (Paid)

1. Upload the authorized PDF to Firebase Storage at `books/<bookId>/document.pdf` (protected by `storage.rules`).
2. Add the Firestore book document with:
   - `isFree: false`
   - `price: <verified positive number in INR>` (example: `99` or `149`)
   - `currency: "INR"`
   - `pdfUrl: ""` (do **not** expose a public URL for paid PDFs!)
   - `pdfStoragePath: "books/<bookId>/document.pdf"`
   - `allowOnlineReading: true`
   - `allowDownload: false` (recommended for paid editions)
   - `isPublished: true`
   - `licenseType: "licensed"` or `"original"`
   - `createdAt` set automatically by `serverTimestamp()`
3. Deploy updated `firestore.rules`, `firestore.indexes.json`, and `storage.rules`.

## Required Netlify Environment Variables (Server-only vs Client)

Do **not** paste secret values in chat. Verify these variable names in **Netlify Site configuration → Environment variables**:

### Client (Build-time `VITE_` variables)
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_VAPID_KEY` (for FCM push notifications)
- `VITE_TURNSTILE_SITE_KEY` (if Turnstile is enabled)

### Server-only (Netlify Functions — NEVER prefix with `VITE_`)
- `FIREBASE_SERVICE_ACCOUNT_JSON` (used by `razorpay.mjs` to verify orders, check `books` prices, and write verified `purchases`)
- `RAZORPAY_KEY_ID` (already added by you per your setup — verify it is active for Production context)
- `RAZORPAY_KEY_SECRET` (already added by you per your setup — keep server-only)
- `RAZORPAY_WEBHOOK_SECRET` (set in Razorpay Dashboard → Webhooks → `https://<your-site>/api/payments/webhook` and add the matching secret in Netlify for raw-body webhook signature verification)
- `TURNSTILE_SECRET_KEY` (optional, existing Turnstile check)
- `GEMINI_API_KEY` (optional, existing AI story helper)
