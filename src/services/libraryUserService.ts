import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../config/firebase";
import type { PurchaseRecord, ReadingHistoryRecord } from "../types";
import { toEpochMs } from "../utils/firestoreDates";

export const GUEST_USER_SCOPE = "guest-user-session";
const LEGACY_BOOKMARKS_KEY = "kaviyam_bookmarks";
const LEGACY_HISTORY_KEY = "kaviyam_reading_history";

function getBookmarksKey(scopeUserId?: string | null): string {
  const scope = scopeUserId && scopeUserId.trim() ? scopeUserId.trim() : GUEST_USER_SCOPE;
  return scope === GUEST_USER_SCOPE
    ? "kaviyam_bookmarks_guest"
    : `kaviyam_bookmarks_user_${scope}`;
}

function getHistoryKey(scopeUserId?: string | null): string {
  const scope = scopeUserId && scopeUserId.trim() ? scopeUserId.trim() : GUEST_USER_SCOPE;
  return scope === GUEST_USER_SCOPE
    ? "kaviyam_reading_history_guest"
    : `kaviyam_reading_history_user_${scope}`;
}

/**
 * Removes legacy shared keys and (optionally) a signed-out user's cached local data
 * so a subsequent user or guest session never sees another user's data.
 */
export function clearLocalUserReadingData(previousUserId?: string | null) {
  try {
    localStorage.removeItem(LEGACY_BOOKMARKS_KEY);
    localStorage.removeItem(LEGACY_HISTORY_KEY);
    if (previousUserId && previousUserId !== GUEST_USER_SCOPE) {
      localStorage.removeItem(getBookmarksKey(previousUserId));
      localStorage.removeItem(getHistoryKey(previousUserId));
    }
  } catch {
    // Ignore storage access errors gracefully
  }
}

export function readLocalBookmarks(scopeUserId: string = GUEST_USER_SCOPE): string[] {
  try {
    const raw = localStorage.getItem(getBookmarksKey(scopeUserId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function writeLocalBookmarks(bookIds: string[], scopeUserId: string = GUEST_USER_SCOPE) {
  try {
    localStorage.setItem(
      getBookmarksKey(scopeUserId),
      JSON.stringify(Array.from(new Set(bookIds)))
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function readLocalReadingHistory(
  scopeUserId: string = GUEST_USER_SCOPE
): Record<string, ReadingHistoryRecord> {
  try {
    const raw = localStorage.getItem(getHistoryKey(scopeUserId));
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object") return {};

    const scoped: Record<string, ReadingHistoryRecord> = {};
    Object.entries(parsed as Record<string, Record<string, unknown>>).forEach(([key, entry]) => {
      if (!entry || typeof entry !== "object") return;
      // Enforce strict per-user isolation even in localStorage
      if (String(entry.userId || "") !== scopeUserId) return;
      const bookId = String(entry.bookId || key || "").trim();
      if (!bookId) return;
      const lastPage = Math.max(
        1,
        Math.floor(Number(entry.lastPage ?? entry.currentPage) || 1)
      );
      const totalRaw = Number(entry.totalPages) || 0;
      const totalPages = totalRaw > 0 ? Math.max(lastPage, Math.floor(totalRaw)) : undefined;
      const progress =
        totalPages && totalPages > 0
          ? Math.min(100, Math.round((lastPage / totalPages) * 100))
          : typeof entry.progress === "number"
            ? Math.min(100, Math.max(0, Math.round(entry.progress)))
            : undefined;
      scoped[bookId] = {
        id: `${scopeUserId}_${bookId}`,
        userId: scopeUserId,
        bookId,
        lastPage,
        currentPage: lastPage,
        ...(totalPages ? { totalPages } : {}),
        ...(typeof progress === "number" ? { progress, progressPercent: progress } : {}),
        updatedAt: entry.updatedAt ?? entry.lastReadAt,
        lastReadAt: entry.lastReadAt ?? entry.updatedAt,
      };
    });
    return scoped;
  } catch {
    return {};
  }
}

export function writeLocalReadingHistory(
  map: Record<string, ReadingHistoryRecord>,
  scopeUserId: string = GUEST_USER_SCOPE
) {
  try {
    const filtered: Record<string, ReadingHistoryRecord> = {};
    Object.entries(map).forEach(([bookId, entry]) => {
      if (entry && entry.userId === scopeUserId) {
        filtered[bookId] = entry;
      }
    });
    localStorage.setItem(getHistoryKey(scopeUserId), JSON.stringify(filtered));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/**
 * Pure helper to build a canonical, duplicate-free `reading_history` document.
 * Always produces deterministic document ID `${userId}_${bookId}` and strict field types.
 */
export function buildReadingHistoryDoc(
  userId: string,
  bookId: string,
  page: number,
  totalPages?: number,
  timestampFactory: () => unknown = () => serverTimestamp()
) {
  const safeUserId = String(userId || "").trim();
  const safeBookId = String(bookId || "").trim();
  if (!safeUserId) throw new Error("userId is required.");
  if (!safeBookId) throw new Error("bookId is required.");

  const lastPage = Math.max(1, Math.floor(Number(page) || 1));
  const rawTotal = Number(totalPages) || 0;
  const hasTotal = rawTotal > 0;
  const safeTotal = hasTotal ? Math.max(lastPage, Math.floor(rawTotal)) : undefined;
  const progress = safeTotal ? Math.min(100, Math.round((lastPage / safeTotal) * 100)) : 0;
  const now = timestampFactory();

  return {
    docId: `${safeUserId}_${safeBookId}`,
    data: {
      // Required canonical schema fields
      userId: safeUserId,
      bookId: safeBookId,
      lastPage,
      ...(safeTotal ? { totalPages: safeTotal } : {}),
      progress,
      updatedAt: now,

      // Backward-compatible legacy fields preserved for existing UI / rules
      currentPage: lastPage,
      progressPercent: progress,
      lastReadAt: now,
    },
  };
}

/**
 * Subscribes to the signed-in user's Firestore `bookmarks` collection.
 */
export function subscribeUserBookmarks(
  userId: string,
  onChange: (bookIds: string[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, "bookmarks"), where("userId", "==", userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = snapshot.docs
        .map((d) => ({
          bookId: String(d.data().bookId || ""),
          createdAt: d.data().createdAt,
        }))
        .filter((item) => item.bookId.length > 0)
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt))
        .map((item) => item.bookId);
      onChange(Array.from(new Set(ids)));
    },
    (error) => {
      console.error("Could not subscribe to bookmarks:", error);
      onError?.(error);
    }
  );
}

/**
 * Adds or removes a bookmark in Firestore `bookmarks/{uid}_{bookId}` using `serverTimestamp()`.
 */
export async function toggleUserBookmark(
  userId: string,
  bookId: string,
  currentlyBookmarked: boolean
) {
  const bookmarkRef = doc(db, "bookmarks", `${userId}_${bookId}`);
  if (currentlyBookmarked) {
    await deleteDoc(bookmarkRef);
  } else {
    await setDoc(bookmarkRef, {
      userId,
      bookId,
      createdAt: serverTimestamp(),
    });
  }
}

/**
 * Subscribes to the signed-in user's Firestore `reading_history` collection.
 * Supports both new (`lastPage`, `progress`, `updatedAt`) and legacy (`currentPage`, `progressPercent`, `lastReadAt`) fields.
 */
export function subscribeReadingHistory(
  userId: string,
  onChange: (history: Record<string, ReadingHistoryRecord>) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, "reading_history"), where("userId", "==", userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const history: Record<string, ReadingHistoryRecord> = {};
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        if (String(data.userId || "") !== userId) return;
        const bookId = String(data.bookId || "").trim();
        if (!bookId) return;
        const lastPage = Math.max(
          1,
          Math.floor(Number(data.lastPage ?? data.currentPage) || 1)
        );
        const rawTotal = Number(data.totalPages) || 0;
        const totalPages = rawTotal > 0 ? Math.max(lastPage, Math.floor(rawTotal)) : undefined;
        const progress = totalPages
          ? Math.min(100, Math.round((lastPage / totalPages) * 100))
          : typeof (data.progress ?? data.progressPercent) === "number"
            ? Math.min(100, Math.max(0, Math.round(Number(data.progress ?? data.progressPercent))))
            : undefined;
        const timestamp = data.updatedAt ?? data.lastReadAt;

        const existing = history[bookId];
        if (!existing || toEpochMs(timestamp) >= toEpochMs(existing.updatedAt as never)) {
          history[bookId] = {
            id: docSnap.id,
            userId,
            bookId,
            lastPage,
            currentPage: lastPage,
            ...(totalPages ? { totalPages } : {}),
            ...(typeof progress === "number" ? { progress, progressPercent: progress } : {}),
            updatedAt: timestamp,
            lastReadAt: data.lastReadAt ?? timestamp,
          };
        }
      });
      onChange(history);
    },
    (error) => {
      console.error("Could not subscribe to reading_history:", error);
      onError?.(error);
    }
  );
}

/**
 * Saves reading progress deterministically to Firestore `reading_history/{userId}_{bookId}`
 * (preventing duplicate documents) AND mirrors legacy `readingProgress/{userId}/books/{bookId}`
 * with `serverTimestamp()`.
 */
export async function saveReadingProgress(
  userId: string,
  bookId: string,
  currentPage: number,
  totalPages?: number
) {
  const { docId, data } = buildReadingHistoryDoc(userId, bookId, currentPage, totalPages);

  await Promise.all([
    setDoc(doc(db, "reading_history", docId), data, { merge: true }),
    setDoc(
      doc(db, "readingProgress", userId, "books", bookId),
      {
        bookId: data.bookId,
        lastPage: data.lastPage,
        currentPage: data.currentPage,
        ...(data.totalPages ? { totalPages: data.totalPages } : {}),
        progress: data.progress,
        progressPercent: data.progressPercent,
        lastReadAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ),
  ]);
}

/**
 * Subscribes to verified purchase records belonging to the signed-in user.
 * Client has read-only access; writes happen strictly in Netlify server functions.
 */
export function subscribeUserPurchases(
  userId: string,
  onChange: (records: PurchaseRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, "purchases"), where("userId", "==", userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: PurchaseRecord[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          const paymentStatus = String(
            data.paymentStatus || (data.status === "active" ? "verified" : "pending")
          );
          const status = String(
            data.status || (paymentStatus === "verified" ? "active" : "revoked")
          );
          return {
            id: docSnap.id,
            userId: String(data.userId || userId),
            bookId: String(data.bookId || ""),
            razorpayOrderId: String(data.razorpayOrderId || data.orderId || ""),
            razorpayPaymentId: String(data.razorpayPaymentId || data.paymentId || ""),
            orderId: data.orderId ? String(data.orderId) : undefined,
            paymentId: data.paymentId ? String(data.paymentId) : undefined,
            amount: Number(data.amount) || 0,
            currency: String(data.currency || "INR"),
            paymentStatus,
            status,
            purchasedAt: data.purchasedAt ?? data.verifiedAt,
            verifiedAt: data.verifiedAt ?? data.purchasedAt,
          };
        })
        .filter(
          (record) =>
            record.bookId.length > 0 &&
            (record.status === "active" || record.paymentStatus === "verified")
        )
        .sort((a, b) => toEpochMs(b.verifiedAt) - toEpochMs(a.verifiedAt));
      onChange(records);
    },
    (error) => {
      console.error("Could not load user purchases:", error);
      onError?.(error);
      onChange([]);
    }
  );
}
