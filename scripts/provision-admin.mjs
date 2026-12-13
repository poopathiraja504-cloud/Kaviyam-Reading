import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { readFile } from "node:fs/promises";

const designatedAdminEmail = "poopathiraja504@gmail.com";

async function getProjectId() {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID;
  const firebaseRc = JSON.parse(await readFile(new URL("../.firebaserc", import.meta.url), "utf8"));
  const projectId = firebaseRc.projects?.default;
  if (!projectId) throw new Error("Set FIREBASE_PROJECT_ID or configure the default project in .firebaserc.");
  return projectId;
}

async function main() {
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.GOOGLE_CLOUD_PROJECT && !process.env.FIREBASE_PROJECT_ID) {
    console.warn("Using Application Default Credentials. Authenticate with a privileged deployment identity first.");
  }

  const projectId = await getProjectId();
  const app = getApps().find((candidate) => candidate.name === "admin-provisioning")
    || initializeApp({
      credential: applicationDefault(),
      projectId,
    }, "admin-provisioning");
  const auth = getAuth(app);

  let user;
  try {
    user = await auth.getUserByEmail(designatedAdminEmail);
  } catch (error) {
    if (error?.code === "auth/user-not-found") {
      throw new Error(
        `No Firebase Authentication account exists for ${designatedAdminEmail}. Create and verify that account in Firebase Console, then rerun this script.`,
      );
    }
    throw error;
  }

  if (user.disabled) throw new Error("The designated administrator account is disabled.");
  if (!user.emailVerified) throw new Error("Verify the designated administrator email before provisioning its claim.");

  if (user.customClaims?.admin === true) {
    console.log(`Administrator claim is already present for ${designatedAdminEmail} (${user.uid}).`);
    return;
  }

  await auth.setCustomUserClaims(user.uid, {
    ...user.customClaims,
    admin: true,
  });

  const verifiedUser = await auth.getUser(user.uid);
  if (verifiedUser.customClaims?.admin !== true) {
    throw new Error("Firebase did not persist the administrator custom claim.");
  }

  console.log(`Assigned and verified admin: true for ${designatedAdminEmail} (${user.uid}).`);
  console.log("The account must obtain a refreshed ID token (sign out/in or call getIdToken(true)) before the claim appears in client tokens.");
}

main().catch((error) => {
  console.error("Administrator provisioning failed:", error);
  process.exitCode = 1;
});
