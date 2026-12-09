import { getApp } from "firebase/app";
import {
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type MessagePayload,
} from "firebase/messaging";
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { auth, db } from "../config/firebase";

export type NotificationType =
  | "new_book"
  | "new_novel"
  | "new_poem"
  | "news_update"
  | "admin_announcement";

export interface UserNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  url?: string;
  read: boolean;
  createdAt?: { toDate: () => Date };
}

async function supportedMessaging() {
  try {
    if (typeof window === "undefined" || !(await isSupported())) return null;
    return getMessaging(getApp());
  } catch (error) {
    console.error("Firebase Messaging is unavailable:", error);
    return null;
  }
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function enablePushNotifications(uid: string) {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    throw new Error("இந்த உலாவியில் அறிவிப்பு வசதி இல்லை.");
  }
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  if (!vapidKey) throw new Error("VITE_FIREBASE_VAPID_KEY அமைக்கப்படவில்லை.");

  const messaging = await supportedMessaging();
  if (!messaging) throw new Error("இந்த உலாவியில் Firebase அறிவிப்புகள் ஆதரிக்கப்படவில்லை.");

  const permission = Notification.permission === "default"
    ? await Notification.requestPermission()
    : Notification.permission;
  if (permission !== "granted") throw new Error("அறிவிப்புகளுக்கான அனுமதி வழங்கப்படவில்லை.");

  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: registration });
  if (!token) throw new Error("அறிவிப்பு பதிவு கிடைக்கவில்லை.");

  const tokenId = await hashToken(token);
  await setDoc(doc(db, "users", uid, "fcmTokens", tokenId), {
    token,
    updatedAt: serverTimestamp(),
    userAgent: navigator.userAgent.slice(0, 300),
  }, { merge: true });
}

export function listenToNotifications(
  uid: string,
  onNotifications: (notifications: UserNotification[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const notificationsQuery = query(
    collection(db, "notifications"),
    where("userId", "==", uid),
    orderBy("createdAt", "desc"),
    limit(40),
  );
  return onSnapshot(notificationsQuery, (snapshot) => {
    onNotifications(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as UserNotification)));
  }, onError);
}

export async function markNotificationRead(notificationId: string) {
  await updateDoc(doc(db, "notifications", notificationId), { read: true });
}

export async function clearNotification(notificationId: string) {
  await deleteDoc(doc(db, "notifications", notificationId));
}

export async function listenForForegroundMessages(
  onNotification: (payload: MessagePayload) => void,
): Promise<Unsubscribe | null> {
  const messaging = await supportedMessaging();
  if (!messaging) return null;
  return onMessage(messaging, (payload) => {
    onNotification(payload);
    if (Notification.permission === "granted" && payload.notification?.title) {
      new Notification(payload.notification.title, {
        body: payload.notification.body || "",
        icon: "/favicon.ico",
      });
    }
  });
}

export async function publishNotification(input: {
  type: NotificationType;
  title: string;
  body: string;
  url?: string;
}) {
  const user = auth.currentUser;
  if (!user) throw new Error("நிர்வாகியாக உள்நுழையவும்.");
  const idToken = await user.getIdToken();
  const response = await fetch("/.netlify/functions/send-notification", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ ...input, url: input.url || "/" }),
  });
  const result = await response.json() as { success?: boolean; error?: string; recipients?: number; sentDevices?: number };
  if (!response.ok || result.success !== true) {
    throw new Error(result.error || "அறிவிப்பை அனுப்ப முடியவில்லை.");
  }
  return result;
}
