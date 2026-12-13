import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { auth, db } from "../config/firebase";
import type { FirestoreBook } from "../types/firestore";

export interface AdminChapter {
  id: string;
  novelId: string;
  chapterNumber: number;
  titleTamil: string;
  titleEnglish?: string;
  content: string;
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminDashboardData {
  totalUsers: number;
  totalBooks: number;
  totalNovels: number;
  totalChapters: number;
  totalPoems: number;
  totalReviews: number;
  publishedContent: number;
  draftContent: number;
  notifications: number;
  unreadNotifications: number;
  recentUsers: Array<{ id: string; displayName?: string; email?: string; createdAt?: unknown }>;
  recentBooks: FirestoreBook[];
  recentNovels: FirestoreBook[];
  recentReviews: Array<Record<string, unknown> & { id: string }>;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified: boolean;
  disabled: boolean;
  creationTime: string;
  profile: Record<string, unknown> | null;
}

async function countDocuments(target: ReturnType<typeof collection> | ReturnType<typeof query>) {
  const result = await getCountFromServer(target);
  return result.data().count;
}

function documentData<T>(snapshot: QueryDocumentSnapshot<DocumentData>) {
  return { id: snapshot.id, ...snapshot.data() } as T;
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const books = collection(db, "books");
  const users = collection(db, "users");
  const chapters = collection(db, "chapters");
  const reviews = collection(db, "reviews");
  const notifications = collection(db, "notifications");

  const [
    totalUsers,
    totalBooks,
    totalNovels,
    totalChapters,
    totalPoems,
    totalReviews,
    publishedContent,
    draftContent,
    notificationCount,
    unreadNotifications,
    recentUsersSnapshot,
    recentBooksSnapshot,
    recentNovelsSnapshot,
    recentReviewsSnapshot,
  ] = await Promise.all([
    countDocuments(users),
    countDocuments(query(books, where("contentType", "==", "book"))),
    countDocuments(query(books, where("contentType", "==", "novel"))),
    countDocuments(chapters),
    countDocuments(query(books, where("contentType", "==", "poetry"))),
    countDocuments(reviews),
    countDocuments(query(books, where("published", "==", true))),
    countDocuments(query(books, where("published", "==", false))),
    countDocuments(notifications),
    countDocuments(query(notifications, where("read", "==", false))),
    getDocs(query(users, orderBy("createdAt", "desc"), limit(5))),
    getDocs(query(books, where("contentType", "==", "book"), orderBy("createdAt", "desc"), limit(5))),
    getDocs(query(books, where("contentType", "==", "novel"), orderBy("createdAt", "desc"), limit(5))),
    getDocs(query(reviews, orderBy("createdAt", "desc"), limit(5))),
  ]);

  return {
    totalUsers,
    totalBooks,
    totalNovels,
    totalChapters,
    totalPoems,
    totalReviews,
    publishedContent,
    draftContent,
    notifications: notificationCount,
    unreadNotifications,
    recentUsers: recentUsersSnapshot.docs.slice(0, 5).map((snapshot) => ({
      id: snapshot.id,
      ...snapshot.data(),
    })),
    recentBooks: recentBooksSnapshot.docs.slice(0, 5).map((snapshot) => documentData<FirestoreBook>(snapshot)),
    recentNovels: recentNovelsSnapshot.docs.slice(0, 5).map((snapshot) => documentData<FirestoreBook>(snapshot)),
    recentReviews: recentReviewsSnapshot.docs.slice(0, 5).map((snapshot) => ({
      id: snapshot.id,
      ...snapshot.data(),
    })),
  };
}

export async function getAdminBooks() {
  const snapshot = await getDocs(collection(db, "books"));
  return snapshot.docs.map((item) => documentData<FirestoreBook>(item));
}

export async function getAdminChapters(novelId: string) {
  const snapshot = await getDocs(query(
    collection(db, "chapters"),
    where("novelId", "==", novelId),
    orderBy("chapterNumber", "asc"),
  ));
  return snapshot.docs.map((item) => documentData<AdminChapter>(item));
}

export async function getPublishedNovelChapters(novelId: string) {
  const snapshot = await getDocs(query(
    collection(db, "chapters"),
    where("novelId", "==", novelId),
    where("published", "==", true),
    orderBy("chapterNumber", "asc"),
  ));
  return snapshot.docs.map((item) => documentData<AdminChapter>(item));
}

export async function saveAdminChapter(
  input: Omit<AdminChapter, "id" | "createdAt" | "updatedAt" | "createdBy">,
  uid: string,
  existingChapter?: AdminChapter,
) {
  if (!auth.currentUser || auth.currentUser.uid !== uid) throw new Error("Please sign in again.");
  if (!Number.isInteger(input.chapterNumber) || input.chapterNumber < 1) {
    throw new Error("Chapter number must be a positive whole number.");
  }
  if (!input.titleTamil.trim() || !input.content.trim()) {
    throw new Error("Chapter title and content are required.");
  }

  const siblings = await getDocs(query(collection(db, "chapters"), where("novelId", "==", input.novelId)));
  const duplicate = siblings.docs.find((item) =>
    item.id !== existingChapter?.id && item.data().chapterNumber === input.chapterNumber,
  );
  if (duplicate) throw new Error(`Chapter ${input.chapterNumber} already exists for this novel.`);

  const nextId = `chapter_${input.novelId}_${input.chapterNumber}`;
  const nextRef = doc(db, "chapters", nextId);
  const payload = {
    ...input,
    titleTamil: input.titleTamil.trim(),
    titleEnglish: input.titleEnglish?.trim() || "",
    content: input.content.trim(),
    createdBy: existingChapter?.createdBy || uid,
    updatedAt: serverTimestamp(),
    createdAt: existingChapter?.createdAt || serverTimestamp(),
  };

  await runTransaction(db, async (transaction) => {
    const target = await transaction.get(nextRef);
    if (target.exists() && target.id !== existingChapter?.id) {
      throw new Error(`Chapter ${input.chapterNumber} already exists for this novel.`);
    }

    const oldRef = existingChapter ? doc(db, "chapters", existingChapter.id) : null;
    const oldSnapshot = oldRef ? await transaction.get(oldRef) : null;
    if (oldRef && !oldSnapshot?.exists()) throw new Error("The chapter no longer exists. Reload the list and try again.");

    if (oldRef && oldRef.id !== nextId) {
      transaction.set(nextRef, payload);
      transaction.delete(oldRef);
    } else {
      transaction.set(nextRef, payload, { merge: true });
    }
  });
  return { ...payload, id: nextId } as AdminChapter;
}

export async function deleteAdminChapter(chapterId: string) {
  await deleteDoc(doc(db, "chapters", chapterId));
}

export async function getAdminUsersPage(pageToken?: string, pageSize = 25) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again.");
  const idToken = await user.getIdToken();
  const params = new URLSearchParams({ pageSize: String(pageSize) });
  if (pageToken) params.set("pageToken", pageToken);
  const response = await fetch(`/.netlify/functions/admin-users?${params}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const result = await response.json() as {
    users?: AdminUserRecord[];
    nextPageToken?: string;
    error?: string;
  };
  if (!response.ok || !result.users) {
    throw new Error(result.error || "Could not load Firebase user accounts.");
  }
  return result;
}
