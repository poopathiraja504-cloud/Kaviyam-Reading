import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "../config/firebase";
import type { FirestoreUser } from "../types/firestore";

export async function getUserProfile(uid: string) {
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? snapshot.data() as FirestoreUser : null;
}

export async function updateUserProfile(uid: string, changes: Partial<FirestoreUser>) {
  await updateDoc(doc(db, "users", uid), { ...changes, updatedAt: serverTimestamp() });
}

export async function createUserProfile(uid: string, profile: Omit<FirestoreUser, "createdAt" | "updatedAt">) {
  await setDoc(doc(db, "users", uid), {
    ...profile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
