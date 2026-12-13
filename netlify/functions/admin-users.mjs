import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function getAdminServices() {
  const serviceAccountText = Netlify.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!serviceAccountText) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");

  const existing = getApps().find((app) => app.name === "kaviyam-admin-users");
  const adminApp = existing || initializeApp({
    credential: cert(JSON.parse(serviceAccountText)),
    projectId: Netlify.env.get("VITE_FIREBASE_PROJECT_ID"),
  }, "kaviyam-admin-users");

  return { auth: getAuth(adminApp), db: getFirestore(adminApp) };
}

export default async (request) => {
  if (request.method !== "GET") {
    return Response.json({ error: "Method not allowed." }, { status: 405 });
  }

  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) return Response.json({ error: "Authentication required." }, { status: 401 });

  try {
    const { auth, db } = getAdminServices();
    const decoded = await auth.verifyIdToken(idToken, true);
    if (decoded.admin !== true) {
      return Response.json({ error: "Administrator access required." }, { status: 403 });
    }

    const params = new URL(request.url).searchParams;
    const requestedPageSize = Number(params.get("pageSize") || 25);
    const pageSize = Number.isInteger(requestedPageSize)
      ? Math.min(100, Math.max(1, requestedPageSize))
      : 25;
    const pageToken = params.get("pageToken") || undefined;
    if (pageToken && pageToken.length > 4096) {
      return Response.json({ error: "Invalid page token." }, { status: 400 });
    }

    const page = await auth.listUsers(pageSize, pageToken);
    const users = await Promise.all(page.users.map(async (user) => {
      const profileSnapshot = await db.collection("users").doc(user.uid).get();
      const profile = profileSnapshot.data();
      return {
        uid: user.uid,
        email: user.email || "",
        displayName: user.displayName || profile?.displayName || user.email?.split("@")[0] || "Reader",
        ...(user.photoURL ? { photoURL: user.photoURL } : {}),
        emailVerified: user.emailVerified,
        disabled: user.disabled,
        creationTime: user.metadata.creationTime,
        profile: profile ? {
          bio: typeof profile.bio === "string" ? profile.bio : "",
          preferredLanguage: profile.preferredLanguage === "en" ? "en" : "ta",
          preferredTheme: profile.preferredTheme === "dark" ? "dark" : "light",
        } : null,
      };
    }));

    return Response.json({ users, nextPageToken: page.pageToken || null }, {
      headers: { "Cache-Control": "no-store" },
    });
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
    if (error?.code === "auth/invalid-page-token") {
      return Response.json({ error: "Invalid page token." }, { status: 400 });
    }
    console.error("Could not load Firebase users for admin:", error);
    return Response.json({ error: "Could not load Firebase user accounts." }, { status: 500 });
  }
};
