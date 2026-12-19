import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { getCategoryLabel, normalizeCategoryId } from "../data/tamilCategories";
import type { Book } from "../types";
import type { FirestoreBook, NewBookInput } from "../types/firestore";
import { toEpochMs } from "../utils/firestoreDates";

const VALID_CONTENT_TYPES = new Set<FirestoreBook["contentType"]>([
  "book",
  "novel",
  "short_story",
  "poetry",
  "article",
  "politics",
  "history",
  "children",
  "current_affairs",
  "news_link",
]);

function mapCategoryToContentType(category: string): FirestoreBook["contentType"] {
  const normalized = normalizeCategoryId(category);
  switch (normalized) {
    case "tamil-novels":
      return "novel";
    case "short-stories":
      return "short_story";
    case "poetry":
      return "poetry";
    case "history":
      return "history";
    case "children":
      return "children";
    case "general-knowledge":
      return "article";
    default:
      return VALID_CONTENT_TYPES.has(category as FirestoreBook["contentType"])
        ? (category as FirestoreBook["contentType"])
        : "book";
  }
}

function makeSlug(title: string, suffix?: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64) || "tamil-book";
  return suffix ? `${base}-${suffix}` : base;
}

/**
 * Validates and builds a strict Firestore payload for creating a new book.
 * Always assigns `createdAt: serverTimestamp()` and `updatedAt: serverTimestamp()`
 * so the user never enters Date/Time manually in Firebase Console.
 */
export function buildNewBookPayload(input: NewBookInput, uid: string) {
  const title = String(input.title ?? "").trim();
  const author = String(input.author ?? "").trim();
  const category = normalizeCategoryId(String(input.category ?? "tamil-literature"));
  const description = String(input.description ?? "").trim();
  const coverUrl = String(input.coverUrl ?? "").trim();
  const pdfUrl = String(input.pdfUrl ?? "").trim();
  const isFree = Boolean(input.isFree);
  const rawPrice = Number(input.price ?? 0);
  const price = isFree ? 0 : Number.isFinite(rawPrice) && rawPrice > 0 ? Number(rawPrice.toFixed(2)) : 0;
  const isPublished = Boolean(input.isPublished);
  const language: "ta" | "en" = input.language === "en" ? "en" : "ta";
  const licenseType = input.licenseType || (isFree ? "public_domain" : "licensed");
  const contentType = mapCategoryToContentType(category);
  const pdfStoragePath = input.pdfStoragePath?.trim() || "";
  const hasReadablePdf = Boolean(pdfUrl || pdfStoragePath);

  if (!title) throw new Error("Book title is required (string).");
  if (!author) throw new Error("Book author is required (string).");
  if (!description) throw new Error("Book description is required (string).");
  if (!isFree && price <= 0) throw new Error("Paid books must have a numeric price greater than 0.");

  const copyrightStatus: FirestoreBook["copyrightStatus"] =
    licenseType === "public_domain"
      ? "public_domain"
      : licenseType === "cc"
        ? "cc"
        : licenseType === "licensed"
          ? "licensed"
          : "cleared";

  return {
    // Requested canonical schema with strict Firestore data types
    title,
    author,
    category,
    description,
    coverUrl,
    pdfUrl,
    price,
    isFree,
    isPublished,
    createdAt: serverTimestamp(),

    // Additional library & store metadata
    coverImage: coverUrl,
    pdfStoragePath,
    bookType: isFree ? ("free" as const) : ("premium" as const),
    currency: (input.currency || "INR").toUpperCase(),
    licenseType,
    licenseInformation: input.licenseInformation?.trim() || "",
    ...(input.licenseUrl?.trim() ? { licenseUrl: input.licenseUrl.trim() } : {}),
    ...(input.sourceName?.trim() ? { sourceName: input.sourceName.trim() } : {}),
    ...(input.sourceUrl?.trim() ? { sourceUrl: input.sourceUrl.trim() } : {}),
    ...(input.publicationInfo?.trim() ? { publicationInfo: input.publicationInfo.trim() } : {}),
    ...(input.publisher?.trim() ? { publisher: input.publisher.trim() } : {}),
    ...(typeof input.pageCount === "number" && Number.isFinite(input.pageCount) && input.pageCount > 0
      ? { pageCount: Math.round(input.pageCount) }
      : {}),

    // Backward-compatible legacy Kaviyam fields
    titleTamil: title,
    slug: makeSlug(title, Math.random().toString(36).slice(2, 8)),
    authorId: makeSlug(author),
    authorName: author,
    descriptionTamil: description,
    contentType,
    categoryIds: [category],
    tags: Array.isArray(input.tags) ? input.tags.filter((t) => typeof t === "string" && t.trim()) : [],
    language,
    ...(input.coverPath?.trim() ? { coverPath: input.coverPath.trim() } : {}),
    ...(pdfStoragePath
      ? { filePath: pdfStoragePath, fileType: "pdf" as const }
      : {}),
    copyrightStatus,
    allowOnlineReading: input.allowOnlineReading ?? hasReadablePdf,
    allowDownload: input.allowDownload ?? (isFree && hasReadablePdf),
    isPaid: !isFree,
    accessLevel: input.accessLevel || "public",
    featured: Boolean(input.featured),
    published: isPublished,
    publishedAt: isPublished ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
    createdBy: uid,
  };
}

/**
 * Converts a Firestore `books` document (legacy or new schema) into the UI `Book` model.
 */
export function normalizeFirestoreBook(
  record: FirestoreBook & Record<string, unknown>
): Book {
  const title =
    (typeof record.title === "string" && record.title.trim()) ||
    record.titleTamil ||
    "Untitled Book";
  const author =
    (typeof record.author === "string" && record.author.trim()) ||
    record.authorName ||
    "Unknown Author";
  const description =
    (typeof record.description === "string" && record.description.trim()) ||
    record.descriptionTamil ||
    "";
  const coverUrl =
    (typeof record.coverUrl === "string" && record.coverUrl.trim()) ||
    (typeof record.coverImage === "string" && record.coverImage.trim()) ||
    "";
  const rawPdfUrl = typeof record.pdfUrl === "string" ? record.pdfUrl.trim() : "";
  const pdfStoragePath =
    (typeof record.pdfStoragePath === "string" && record.pdfStoragePath.trim()) ||
    (typeof record.filePath === "string" && record.filePath.trim()) ||
    "";

  const rawCategory =
    (typeof record.category === "string" && record.category.trim()) ||
    (Array.isArray(record.categoryIds) && typeof record.categoryIds[0] === "string"
      ? record.categoryIds[0]
      : record.contentType) ||
    "tamil-literature";
  const category = normalizeCategoryId(rawCategory);
  const categoryLabelTa = getCategoryLabel(category, "ta");

  const parsedPrice = Number(record.price);
  const numericPrice =
    Number.isFinite(parsedPrice) && parsedPrice > 0
      ? parsedPrice
      : 0;

  const isFree =
    typeof record.isFree === "boolean"
      ? record.isFree
      : record.bookType === "premium"
        ? false
        : record.isPaid === true
          ? false
          : true;
  const isPaid = !isFree && numericPrice > 0;
  const bookType: "free" | "premium" = isPaid ? "premium" : "free";
  const isPublished =
    typeof record.isPublished === "boolean"
      ? record.isPublished
      : record.published === true;

  const content = typeof record.contentTamil === "string" ? record.contentTamil : "";
  const savedChapters = Array.isArray(record.chapters)
    ? (record.chapters as Book["chapters"])
    : [];
  const hasVerifiedPdf = Boolean(rawPdfUrl || pdfStoragePath);

  return {
    id: record.id,
    title,
    tamilTitle: record.titleTamil || title,
    englishTitle: record.titleEnglish,
    author,
    description,
    coverUrl: coverUrl || `/covers/thirukkural.svg`,
    coverImage: coverUrl || `/covers/thirukkural.svg`,
    genre: categoryLabelTa,
    category,
    categoryLabelTa,
    categoryIds: Array.isArray(record.categoryIds) && record.categoryIds.length > 0
      ? record.categoryIds
      : [category],
    tags: Array.isArray(record.tags) ? record.tags : [],
    language: record.language || "ta",
    chapters: savedChapters.length
      ? savedChapters
      : content
        ? [{ chapterTitle: title, content }]
        : [],
    rating: typeof record.rating === "number" ? record.rating : 0,
    ratingCount: typeof record.ratingCount === "number" ? record.ratingCount : 0,
    reviews: Array.isArray(record.reviews) ? (record.reviews as Book["reviews"]) : [],
    pdfUrl: rawPdfUrl || undefined,
    storagePath: pdfStoragePath || undefined,
    pdfStoragePath: pdfStoragePath || undefined,
    isPdf: hasVerifiedPdf || record.fileType === "pdf",
    hasVerifiedPdf,
    editionStatus: pdfStoragePath
      ? "verified_storage_pdf"
      : rawPdfUrl
        ? "verified_local_pdf"
        : "pdf_pending",
    fileSize:
      typeof record.fileSize === "number" && record.fileSize > 0
        ? `${Math.max(1, Math.round(record.fileSize / 1024))} KB`
        : undefined,
    pageCount:
      typeof record.pageCount === "number" && record.pageCount > 0
        ? record.pageCount
        : undefined,
    publisher: record.publisher,
    publicationInfo:
      typeof record.publicationInfo === "string" && record.publicationInfo.trim()
        ? record.publicationInfo
        : record.publicationDate || (record.publicationYear ? String(record.publicationYear) : undefined),
    allowDownload: record.allowDownload === true,
    allowReadOnline: record.allowOnlineReading !== false && hasVerifiedPdf,
    isPaid,
    isFree: !isPaid,
    bookType,
    price: isPaid ? numericPrice : 0,
    numericPrice,
    currency: typeof record.currency === "string" && record.currency.trim() ? record.currency : "INR",
    isPublished,
    featured: Boolean(record.featured),
    popularity: typeof record.popularity === "number" ? record.popularity : 50,
    licenseType: record.licenseType,
    licenseInformation:
      typeof record.licenseInformation === "string" && record.licenseInformation.trim()
        ? record.licenseInformation
        : record.licenseType === "public_domain"
          ? "பொது உரிமம் (Public Domain)"
          : record.licenseType === "cc"
            ? "Creative Commons"
            : record.licenseType === "licensed"
              ? "உரிமம் பெற்ற வெளியீடு (Licensed Edition)"
              : "சரிபார்க்கப்பட்ட மூலப் படைப்பு",
    licenseUrl: record.licenseUrl,
    sourceName: record.sourceName,
    sourceUrl: record.sourceUrl,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    publishedAt: record.publishedAt,
  };
}

/**
 * Fetches published books supporting BOTH the canonical schema (`isPublished: true`,
 * ordered by `createdAt`) and the legacy schema (`published: true`, ordered by `publishedAt`).
 * Falls back cleanly if a composite Firestore index has not yet been deployed.
 */
export async function getPublishedBooks(pageSize = 60, signedIn = false): Promise<FirestoreBook[]> {
  const booksRef = collection(db, "books");
  const results = new Map<string, FirestoreBook>();

  const queries = [
    query(booksRef, where("isPublished", "==", true), orderBy("createdAt", "desc"), limit(pageSize)),
    query(
      booksRef,
      where("published", "==", true),
      where("accessLevel", signedIn ? "in" : "==", signedIn ? ["public", "signed_in"] : "public"),
      orderBy("publishedAt", "desc"),
      limit(pageSize)
    ),
  ];

  const settled = await Promise.allSettled(queries.map((q) => getDocs(q)));
  let hadAnySuccess = false;

  for (const outcome of settled) {
    if (outcome.status === "fulfilled") {
      hadAnySuccess = true;
      outcome.value.docs.forEach((item) => {
        results.set(item.id, { id: item.id, ...item.data() } as FirestoreBook);
      });
    }
  }

  // Fallback without orderBy when composite index isn't deployed yet
  if (!hadAnySuccess) {
    const fallbackSettled = await Promise.allSettled([
      getDocs(query(booksRef, where("isPublished", "==", true), limit(pageSize))),
      getDocs(query(booksRef, where("published", "==", true), limit(pageSize))),
    ]);
    for (const outcome of fallbackSettled) {
      if (outcome.status === "fulfilled") {
        outcome.value.docs.forEach((item) => {
          const data = item.data();
          if (data.accessLevel === "signed_in" && !signedIn) return;
          results.set(item.id, { id: item.id, ...data } as FirestoreBook);
        });
      }
    }
  }

  return Array.from(results.values()).sort(
    (a, b) => toEpochMs((b.createdAt ?? b.publishedAt) as never) - toEpochMs((a.createdAt ?? a.publishedAt) as never)
  );
}

export async function getBook(bookId: string) {
  const snapshot = await getDoc(doc(db, "books", bookId));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as FirestoreBook;
}

/**
 * Creates a brand-new book document with automatic `serverTimestamp()` for `createdAt`.
 * Never overwrites an existing book document.
 */
export async function createBook(input: NewBookInput, uid: string, customBookId?: string) {
  const payload = buildNewBookPayload(input, uid);
  if (customBookId) {
    const ref = doc(db, "books", customBookId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      throw new Error(`Book "${customBookId}" already exists. Use updateBook() to preserve createdAt.`);
    }
    await setDoc(ref, payload);
    return customBookId;
  }

  const createdRef = await addDoc(collection(db, "books"), payload);
  return createdRef.id;
}

/**
 * Saves a book document while preserving existing `createdAt` if the document already exists.
 * For brand-new documents, automatically writes `createdAt: serverTimestamp()` and
 * normalized Firestore data types.
 */
export async function saveBook(
  bookId: string,
  book: Omit<FirestoreBook, "id" | "createdAt" | "updatedAt">,
  uid: string
) {
  const ref = doc(db, "books", bookId);
  const existing = await getDoc(ref);
  const existingData = existing.exists() ? existing.data() : null;

  const isFree = typeof book.isFree === "boolean" ? book.isFree : book.isPaid !== true;
  const rawPrice = Number(book.price ?? 0);
  const price = isFree ? 0 : Number.isFinite(rawPrice) && rawPrice > 0 ? Number(rawPrice.toFixed(2)) : 0;
  const isPublished = typeof book.isPublished === "boolean" ? book.isPublished : book.published === true;
  const title = (book.title || book.titleTamil || "").trim();
  const author = (book.author || book.authorName || "").trim();
  const category = normalizeCategoryId(book.category || book.categoryIds?.[0] || book.contentType);
  const description = (book.description || book.descriptionTamil || "").trim();
  const coverUrl = (book.coverUrl || book.coverImage || "").trim();
  const pdfUrl = (book.pdfUrl || "").trim();
  const pdfStoragePath = (book.pdfStoragePath || book.filePath || "").trim();

  await setDoc(
    ref,
    {
      ...book,
      title,
      author,
      category,
      description,
      coverUrl,
      coverImage: coverUrl,
      pdfUrl,
      pdfStoragePath,
      price,
      isFree,
      isPaid: !isFree,
      bookType: isFree ? "free" : "premium",
      currency: (book.currency || "INR").toUpperCase(),
      isPublished,
      published: isPublished,
      createdBy: existingData?.createdBy || uid,
      // Only assign createdAt on initial creation — never overwrite existing createdAt!
      createdAt: existingData?.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
      publishedAt: isPublished
        ? existingData?.publishedAt ?? serverTimestamp()
        : null,
    },
    { merge: true }
  );
}

/**
 * Updates an existing book without touching `createdAt`.
 */
export async function updateBook(bookId: string, changes: Partial<FirestoreBook>) {
  const safeChanges: Record<string, unknown> = { ...changes };
  delete safeChanges.createdAt; // Protect immutable creation timestamp

  if (typeof changes.isFree === "boolean") {
    safeChanges.isPaid = !changes.isFree;
    safeChanges.bookType = changes.isFree ? "free" : "premium";
    if (changes.isFree) safeChanges.price = 0;
  } else if (typeof changes.isPaid === "boolean") {
    safeChanges.isFree = !changes.isPaid;
    safeChanges.bookType = changes.isPaid ? "premium" : "free";
    if (!changes.isPaid) safeChanges.price = 0;
  }
  if (typeof changes.price === "number" && Number.isFinite(changes.price)) {
    safeChanges.price = changes.price >= 0 ? Number(changes.price.toFixed(2)) : 0;
  }
  if (typeof changes.isPublished === "boolean") {
    safeChanges.published = changes.isPublished;
  } else if (typeof changes.published === "boolean") {
    safeChanges.isPublished = changes.published;
  }
  if (typeof changes.titleTamil === "string" && !safeChanges.title) {
    safeChanges.title = changes.titleTamil;
  }
  if (typeof changes.authorName === "string" && !safeChanges.author) {
    safeChanges.author = changes.authorName;
  }
  if (typeof changes.descriptionTamil === "string" && !safeChanges.description) {
    safeChanges.description = changes.descriptionTamil;
  }
  if (Array.isArray(changes.categoryIds) && changes.categoryIds[0] && !safeChanges.category) {
    safeChanges.category = normalizeCategoryId(changes.categoryIds[0]);
  }

  await updateDoc(doc(db, "books", bookId), {
    ...safeChanges,
    updatedAt: serverTimestamp(),
  });
}
