import { collection, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "../config/firebase";

export interface NewsLinkRecord {
  id: string;
  headline: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: unknown;
  category: string;
  thumbnailPath?: string;
  published: boolean;
  createdBy?: string;
  licenseType?: string;
  licenseUrl?: string;
}

export async function saveNewsLink(
  newsId: string,
  record: Omit<NewsLinkRecord, "id" | "publishedAt">,
  uid: string,
) {
  await setDoc(doc(db, "newsLinks", newsId), {
    ...record,
    createdBy: uid,
    publishedAt: record.published ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  });
}

export async function getNewsLinks(pageSize = 12) {
  const snapshot = await getDocs(query(
    collection(db, "newsLinks"),
    where("published", "==", true),
    orderBy("publishedAt", "desc"),
    limit(pageSize),
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as NewsLinkRecord));
}
