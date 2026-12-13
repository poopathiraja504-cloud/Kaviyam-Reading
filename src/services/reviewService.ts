import {
  average,
  collection,
  count,
  doc,
  getAggregateFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type AggregateField,
} from "firebase/firestore";
import { auth, db } from "../config/firebase";

export type ReviewContentType = "book" | "novel" | "poem";
export type ReviewStatus = "pending" | "approved" | "rejected";

export interface ContentReview {
  id: string;
  contentId: string;
  contentType: ReviewContentType;
  userId: string;
  userName: string;
  userPhoto?: string;
  rating: number;
  comment: string;
  moderationStatus: ReviewStatus;
  createdAt?: { toDate: () => Date };
}

export interface ReviewSummary {
  reviews: ContentReview[];
  averageRating: number;
  reviewCount: number;
}

function reviewDocumentId(contentType: ReviewContentType, contentId: string, userId: string) {
  return `${contentType}_${contentId}_${userId}`;
}

export async function getReviewSummary(
  contentType: ReviewContentType,
  contentId: string,
): Promise<ReviewSummary> {
  const reviews = collection(db, "reviews");
  const baseQuery = query(
    reviews,
    where("contentType", "==", contentType),
    where("contentId", "==", contentId),
    where("moderationStatus", "==", "approved"),
  );
  const [page, aggregate] = await Promise.all([
    getDocs(query(baseQuery, orderBy("createdAt", "desc"), limit(50))),
    getAggregateFromServer(baseQuery, {
      averageRating: average("rating") as AggregateField<number>,
      reviewCount: count(),
    }),
  ]);
  return {
    reviews: page.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }) as ContentReview),
    averageRating: aggregate.data().averageRating || 0,
    reviewCount: aggregate.data().reviewCount,
  };
}

export async function getMyReview(contentType: ReviewContentType, contentId: string, userId: string) {
  const snapshot = await getDoc(doc(db, "reviews", reviewDocumentId(contentType, contentId, userId)));
  return snapshot.exists()
    ? ({ id: snapshot.id, ...snapshot.data() } as ContentReview)
    : null;
}

export async function saveReview(input: {
  contentType: ReviewContentType;
  contentId: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  rating: number;
  comment: string;
}): Promise<ReviewStatus> {
  const firebaseUser = auth.currentUser;
  if (!firebaseUser || firebaseUser.uid !== input.userId) {
    throw new Error("Please sign in with your account to submit a review.");
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new Error("Rating must be between 1 and 5 stars.");
  }
  const comment = input.comment.trim();
  if (comment.length > 2000) throw new Error("Review must be 2,000 characters or fewer.");
  const reviewRef = doc(db, "reviews", reviewDocumentId(input.contentType, input.contentId, input.userId));
  const existing = await getDoc(reviewRef);
  const fields = {
    rating: input.rating,
    comment,
    updatedAt: serverTimestamp(),
  };

  if (existing.exists()) {
    await updateDoc(reviewRef, { ...fields, moderationStatus: "pending" });
    return "pending" as const;
  }

  await setDoc(reviewRef, {
    contentType: input.contentType,
    contentId: input.contentId,
    userId: input.userId,
    userName: input.userName,
    ...(input.userPhoto ? { userPhoto: input.userPhoto } : {}),
    ...fields,
    moderationStatus: "pending",
    createdAt: serverTimestamp(),
  });
  return "pending" as const;
}

export async function getPendingReviews() {
  const snapshot = await getDocs(query(
    collection(db, "reviews"),
    where("moderationStatus", "==", "pending"),
    orderBy("createdAt", "asc"),
    limit(100),
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as ContentReview);
}

export async function moderateReview(reviewId: string, moderationStatus: "approved" | "rejected") {
  await updateDoc(doc(db, "reviews", reviewId), {
    moderationStatus,
    updatedAt: serverTimestamp(),
  });
}
