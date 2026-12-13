import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

const validTypes = new Set([
  "new_book",
  "new_novel",
  "new_poem",
  "news_update",
  "admin_announcement",
]);

function getAdminServices() {
  const serviceAccountText = Netlify.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!serviceAccountText) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");

  const existing = getApps().find((app) => app.name === "kaviyam-netlify");
  const adminApp = existing || initializeApp({
    credential: cert(JSON.parse(serviceAccountText)),
    projectId: Netlify.env.get("VITE_FIREBASE_PROJECT_ID"),
  }, "kaviyam-netlify");

  return {
    auth: getAuth(adminApp),
    db: getFirestore(adminApp),
    messaging: getMessaging(adminApp),
  };
}

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) return Response.json({ error: "Authentication required." }, { status: 401 });

  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const type = typeof input?.type === "string" ? input.type : "";
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  const url = typeof input?.url === "string" ? input.url.trim() : "/";
  let internalUrl;
  try {
    internalUrl = new URL(url, "https://kaviyam.invalid");
  } catch {
    return Response.json({ error: "Invalid notification details." }, { status: 400 });
  }
  if (!validTypes.has(type) || !title || title.length > 120 || !body || body.length > 1000
    || !url.startsWith("/") || internalUrl.origin !== "https://kaviyam.invalid") {
    return Response.json({ error: "Invalid notification details." }, { status: 400 });
  }

  try {
    const { auth, db, messaging } = getAdminServices();
    const decoded = await auth.verifyIdToken(idToken, true);
    if (decoded.admin !== true) {
      return Response.json({ error: "Administrator access required." }, { status: 403 });
    }

    const users = await db.collection("users").get();
    let batch = db.batch();
    let pendingWrites = 0;
    const tokens = [];
    for (const user of users.docs) {
      const notificationRef = db.collection("notifications").doc();
      batch.set(notificationRef, {
        userId: user.id,
        type,
        title,
        body,
        url,
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      });
      pendingWrites += 1;
      if (pendingWrites === 400) {
        await batch.commit();
        batch = db.batch();
        pendingWrites = 0;
      }

      const tokenDocs = await user.ref.collection("fcmTokens").get();
      const pushPreference = await user.ref.collection("notificationPreferences").doc("push").get();
      if (pushPreference.data()?.enabled === true) {
        tokenDocs.forEach((tokenDoc) => {
          const token = tokenDoc.data()?.token;
          if (typeof token === "string" && token) tokens.push({ token, ref: tokenDoc.ref });
        });
      }
    }
    if (pendingWrites) await batch.commit();

    let sentDevices = 0;
    const publicSiteUrl = Netlify.env.get("URL")
      || Netlify.env.get("DEPLOY_PRIME_URL")
      || new URL(request.url).origin;
    for (let index = 0; index < tokens.length; index += 500) {
      const group = tokens.slice(index, index + 500);
      const result = await messaging.sendEachForMulticast({
        tokens: group.map(({ token }) => token),
        notification: { title, body },
        data: { type, url },
        webpush: { fcmOptions: { link: new URL(url, publicSiteUrl).toString() } },
      });
      sentDevices += result.successCount;
      const removals = [];
      result.responses.forEach((response, offset) => {
        if (!response.success && (
          response.error?.code === "messaging/invalid-registration-token"
          || response.error?.code === "messaging/registration-token-not-registered"
        )) {
          removals.push(group[offset].ref.delete());
        }
      });
      await Promise.all(removals);
    }

    return Response.json({ success: true, recipients: users.size, sentDevices });
  } catch (error) {
    if ([
      "auth/id-token-expired",
      "auth/id-token-revoked",
      "auth/invalid-id-token",
      "auth/argument-error",
      "auth/user-disabled",
    ].includes(error?.code)) {
      return Response.json({ error: "Authentication token expired. Sign in again." }, { status: 401 });
    }
    console.error("FCM notification delivery failed:", error);
    return Response.json({ error: "Could not publish notification." }, { status: 500 });
  }
};
