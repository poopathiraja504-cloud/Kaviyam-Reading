import { collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { db } from "../config/firebase";
import type { FirestoreBook } from "../types/firestore";

export async function getPublishedBooks(pageSize = 24, signedIn = false) {
  const snapshot = await getDocs(query(
    collection(db, "books"),
    where("published", "==", true),
    where("accessLevel", signedIn ? "in" : "==", signedIn ? ["public", "signed_in"] : "public"),
    orderBy("publishedAt", "desc"),
    limit(pageSize),
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as FirestoreBook));
}

export async function getBook(bookId: string) {
  const snapshot = await getDoc(doc(db, "books", bookId));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as FirestoreBook;
}

export async function saveBook(bookId: string, book: Omit<FirestoreBook, "id" | "createdAt" | "updatedAt">, uid: string) {
  await setDoc(doc(db, "books", bookId), {
    ...book,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    publishedAt: book.published ? serverTimestamp() : null,
  }, { merge: true });
}

export async function updateBook(bookId: string, changes: Partial<FirestoreBook>) {
  await updateDoc(doc(db, "books", bookId), { ...changes, updatedAt: serverTimestamp() });
}
