#!/usr/bin/env node
/**
 * Add an authorized book to Firestore `books` WITHOUT an Admin Dashboard
 * and WITHOUT manually entering Date/Time in Firebase Console.
 *
 * Usage (dry-run — no credentials required):
 *   node scripts/add-book.mjs --file book.json --dry-run
 *
 * Usage (write to Firestore — requires FIREBASE_SERVICE_ACCOUNT_JSON env var):
 *   $env:FIREBASE_SERVICE_ACCOUNT_JSON = Get-Content -Raw service-account.json
 *   node scripts/add-book.mjs --file book.json
 *
 * Required JSON fields & strict Firestore types:
 *   title: string
 *   author: string
 *   category: string (one of the 12 Tamil Digital Library category IDs)
 *   description: string
 *   coverUrl: string
 *   pdfUrl: string (empty string "" if PDF pending verification)
 *   price: number (0 for free books, > 0 for authorized premium books)
 *   isFree: boolean
 *   isPublished: boolean
 *
 * Automatic fields added by this script:
 *   createdAt: FieldValue.serverTimestamp() (Firestore Timestamp)
 *   updatedAt: FieldValue.serverTimestamp()
 *   publishedAt: FieldValue.serverTimestamp() (when isPublished is true)
 */

import fs from "node:fs";
import path from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const VALID_CATEGORIES = new Set([
  "tamil-literature",
  "sangam-literature",
  "history",
  "tamil-novels",
  "short-stories",
  "poetry",
  "children",
  "science",
  "biography",
  "spiritual",
  "education",
  "general-knowledge",
]);

function parseArgs(argv) {
  const args = { file: "", id: "", dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") args.dryRun = true;
    else if (arg === "--file" && argv[i + 1]) args.file = argv[++i];
    else if (arg === "--id" && argv[i + 1]) args.id = argv[++i];
  }
  return args;
}

export function buildFirestoreBookDocument(raw, timestampFactory = () => FieldValue.serverTimestamp()) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Book JSON must be an object.");
  }
  if (typeof raw.title !== "string" || !raw.title.trim()) {
    throw new Error("`title` must be a non-empty string.");
  }
  if (typeof raw.author !== "string" || !raw.author.trim()) {
    throw new Error("`author` must be a non-empty string.");
  }
  if (typeof raw.category !== "string" || !raw.category.trim()) {
    throw new Error("`category` must be a non-empty string.");
  }
  if (typeof raw.description !== "string" || !raw.description.trim()) {
    throw new Error("`description` must be a non-empty string.");
  }
  if (typeof raw.coverUrl !== "string") {
    throw new Error("`coverUrl` must be a string.");
  }
  if (typeof raw.pdfUrl !== "string") {
    throw new Error("`pdfUrl` must be a string (use \"\" if PDF is pending).");
  }
  if (typeof raw.price !== "number" || !Number.isFinite(raw.price) || raw.price < 0) {
    throw new Error("`price` must be a non-negative finite number (int64 or double).");
  }
  if (typeof raw.isFree !== "boolean") {
    throw new Error("`isFree` must be a boolean.");
  }
  if (typeof raw.isPublished !== "boolean") {
    throw new Error("`isPublished` must be a boolean.");
  }
  if (!raw.isFree && raw.price <= 0) {
    throw new Error("Paid books (`isFree: false`) must have `price > 0`.");
  }

  const category = raw.category.trim();
  if (!VALID_CATEGORIES.has(category)) {
    throw new Error(`Invalid category "${category}". Use one of: ${Array.from(VALID_CATEGORIES).join(", ")}`);
  }

  const title = raw.title.trim();
  const author = raw.author.trim();
  const description = raw.description.trim();
  const coverUrl = raw.coverUrl.trim();
  const pdfUrl = raw.pdfUrl.trim();
  const pdfStoragePath = typeof raw.pdfStoragePath === "string" ? raw.pdfStoragePath.trim() : "";
  const isFree = raw.isFree;
  const price = isFree ? 0 : Number(raw.price.toFixed(2));
  const isPublished = raw.isPublished;
  const hasPdf = Boolean(pdfUrl || pdfStoragePath);
  const licenseType = ["public_domain", "cc", "original", "licensed"].includes(raw.licenseType)
    ? raw.licenseType
    : isFree
      ? "public_domain"
      : "licensed";

  const createdSlug =
    title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 64) || "tamil-book";

  const nowTs = timestampFactory();

  return {
    // Exact canonical requested fields & types
    title,
    author,
    category,
    description,
    coverUrl,
    pdfUrl,
    price,
    isFree,
    isPublished,
    createdAt: nowTs,

    // Additional storefront & compatibility fields
    coverImage: coverUrl,
    pdfStoragePath,
    bookType: isFree ? "free" : "premium",
    currency: typeof raw.currency === "string" && raw.currency.trim() ? raw.currency.trim().toUpperCase() : "INR",
    language: raw.language === "en" ? "en" : "ta",
    licenseType,
    licenseInformation: typeof raw.licenseInformation === "string" ? raw.licenseInformation.trim() : "",
    ...(typeof raw.licenseUrl === "string" && raw.licenseUrl.trim() ? { licenseUrl: raw.licenseUrl.trim() } : {}),
    ...(typeof raw.sourceName === "string" && raw.sourceName.trim() ? { sourceName: raw.sourceName.trim() } : {}),
    ...(typeof raw.sourceUrl === "string" && raw.sourceUrl.trim() ? { sourceUrl: raw.sourceUrl.trim() } : {}),
    ...(typeof raw.publicationInfo === "string" && raw.publicationInfo.trim() ? { publicationInfo: raw.publicationInfo.trim() } : {}),
    ...(typeof raw.publisher === "string" && raw.publisher.trim() ? { publisher: raw.publisher.trim() } : {}),
    ...(typeof raw.pageCount === "number" && Number.isFinite(raw.pageCount) && raw.pageCount > 0 ? { pageCount: Math.round(raw.pageCount) } : {}),
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === "string" && t.trim()) : [],
    featured: Boolean(raw.featured),

    // Backward-compatible legacy Kaviyam schema fields
    titleTamil: title,
    slug: `${createdSlug}-${Math.random().toString(36).slice(2, 8)}`,
    authorId: author.toLowerCase().replace(/\s+/g, "-"),
    authorName: author,
    descriptionTamil: description,
    contentType: category === "tamil-novels" ? "novel" : category === "poetry" ? "poetry" : category === "history" ? "history" : category === "short-stories" ? "short_story" : category === "children" ? "children" : "book",
    categoryIds: [category],
    copyrightStatus: licenseType === "public_domain" ? "public_domain" : licenseType === "cc" ? "cc" : licenseType === "licensed" ? "licensed" : "cleared",
    allowOnlineReading: typeof raw.allowOnlineReading === "boolean" ? raw.allowOnlineReading : hasPdf,
    allowDownload: typeof raw.allowDownload === "boolean" ? raw.allowDownload : isFree && hasPdf,
    isPaid: !isFree,
    accessLevel: "public",
    published: isPublished,
    publishedAt: isPublished ? nowTs : null,
    updatedAt: nowTs,
    createdBy: typeof raw.createdBy === "string" && raw.createdBy.trim() ? raw.createdBy.trim() : "cli-script",
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.file) {
    console.error("Usage: node scripts/add-book.mjs --file <path-to-book.json> [--id <bookId>] [--dry-run]");
    process.exit(1);
  }

  const absolutePath = path.resolve(process.cwd(), args.file);
  const raw = JSON.parse(fs.readFileSync(absolutePath, "utf8"));
  const docData = buildFirestoreBookDocument(raw);

  if (args.dryRun) {
    console.log("Dry-run validation PASSED.");
    console.log("Verified Firestore field types:");
    console.log({
      title: typeof docData.title,
      author: typeof docData.author,
      category: typeof docData.category,
      description: typeof docData.description,
      coverUrl: typeof docData.coverUrl,
      pdfUrl: typeof docData.pdfUrl,
      price: typeof docData.price,
      isFree: typeof docData.isFree,
      isPublished: typeof docData.isPublished,
      createdAt: "FieldValue.serverTimestamp() -> Firestore Timestamp",
    });
    return;
  }

  const serviceAccountText = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!serviceAccountText) {
    console.error("Missing FIREBASE_SERVICE_ACCOUNT_JSON environment variable.");
    process.exit(1);
  }

  const app = getApps()[0] || initializeApp({ credential: cert(JSON.parse(serviceAccountText)) });
  const db = getFirestore(app);

  if (args.id) {
    const ref = db.collection("books").doc(args.id);
    const existing = await ref.get();
    if (existing.exists) {
      throw new Error(`Book "${args.id}" already exists. Refusing to overwrite existing data or createdAt.`);
    }
    await ref.set(docData);
    console.log(`Added book "${args.id}" with automatic serverTimestamp() createdAt.`);
  } else {
    const ref = await db.collection("books").add(docData);
    console.log(`Added book "${ref.id}" with automatic serverTimestamp() createdAt.`);
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join("scripts", "add-book.mjs"));
if (isDirectRun) {
  main().catch((err) => {
    console.error("add-book failed:", err.message || err);
    process.exit(1);
  });
}
