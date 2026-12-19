import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  Crown,
  Download,
  ExternalLink,
  FileCheck2,
  Globe,
  Info,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  BookMarked,
} from "lucide-react";
import type { Book, PurchaseRecord, ReadingHistoryRecord } from "../types";
import type { Language } from "../utils/i18n";
import { getCategoryLabel, normalizeCategoryId } from "../data/tamilCategories";
import { formatFirestoreDate } from "../utils/firestoreDates";
import { purchaseBook } from "../services/paymentService";
import TamilBookCard from "./TamilBookCard";

interface BookDetailsProps {
  book: Book;
  allBooks?: Book[];
  onSelectBook?: (bookId: string) => void;
  onBack: () => void;
  onStartReading: (chapterNum?: number) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  lang: Language;
  onDownloadBook?: (book: Book) => void;
  purchased?: boolean;
  purchaseRecord?: PurchaseRecord;
  purchasedBookIds?: Set<string>;
  bookmarks?: string[];
  readingHistory?: Record<string, ReadingHistoryRecord>;
  onPurchased?: () => void;
  onRequireLogin?: () => void;
  isSignedIn?: boolean;
}

export default function BookDetails({
  book,
  allBooks = [],
  onSelectBook,
  onBack,
  onStartReading,
  isBookmarked,
  onToggleBookmark,
  lang,
  onDownloadBook,
  purchased = false,
  purchaseRecord,
  purchasedBookIds = new Set(),
  bookmarks = [],
  readingHistory = {},
  onPurchased,
  onRequireLogin,
  isSignedIn = false,
}: BookDetailsProps) {
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [purchaseNotice, setPurchaseNotice] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState(false);

  const isPremium = Boolean(
    (book.isPaid || book.isFree === false || book.bookType === "premium") &&
      Number(book.numericPrice ?? book.price ?? 0) > 0
  );
  const priceNumber = Number(book.numericPrice ?? book.price ?? 0);
  const hasVerifiedPdf = Boolean(
    book.hasVerifiedPdf ||
      (book.pdfUrl && book.pdfUrl.trim().length > 0) ||
      (book.pdfStoragePath && book.pdfStoragePath.trim().length > 0) ||
      (book.storagePath && book.storagePath.trim().length > 0)
  );
  const isLocked = isPremium && !purchased;
  const canReadPdf = !isLocked && hasVerifiedPdf;
  const canReadChapters = !isLocked && !hasVerifiedPdf && book.chapters.length > 0;
  const canDownload =
    !isLocked &&
    hasVerifiedPdf &&
    (book.allowDownload === true || (!book.storagePath && !book.pdfStoragePath && Boolean(book.pdfUrl)));

  const progress = readingHistory[book.id];
  const categoryLabel = getCategoryLabel(book.category || book.genre, lang);
  const addedDateLabel = book.createdAt ? formatFirestoreDate(book.createdAt as never, lang) : null;
  const purchasedDateLabel = purchaseRecord?.verifiedAt
    ? formatFirestoreDate(purchaseRecord.verifiedAt as never, lang, true)
    : null;

  const relatedBooks = useMemo(() => {
    const currentCategory = normalizeCategoryId(book.category || book.genre);
    return allBooks
      .filter((item) => item.id !== book.id)
      .sort((a, b) => {
        const aSame = normalizeCategoryId(a.category || a.genre) === currentCategory ? 1 : 0;
        const bSame = normalizeCategoryId(b.category || b.genre) === currentCategory ? 1 : 0;
        if (aSame !== bSame) return bSame - aSame;
        return (b.popularity ?? 0) - (a.popularity ?? 0);
      })
      .slice(0, 4);
  }, [allBooks, book.id, book.category, book.genre]);

  const handlePurchase = async () => {
    setPurchaseError(null);
    setPurchaseNotice(null);
    if (!isSignedIn && onRequireLogin) {
      onRequireLogin();
      return;
    }

    setPurchasing(true);
    try {
      const unlocked = await purchaseBook(book.id, book.title);
      if (unlocked) {
        setPurchaseNotice(
          lang === "ta"
            ? "கட்டணம் சர்வர் மூலம் சரிபார்க்கப்பட்டது! இப்போது புத்தகத்தைப் படிக்கலாம்."
            : "Payment verified on the server. Your book is now unlocked!"
        );
        onPurchased?.();
      }
    } catch (error) {
      setPurchaseError(
        error instanceof Error ? error.message : "Payment failed. Please retry."
      );
    } finally {
      setPurchasing(false);
    }
  };

  const licenseBadgeText = (() => {
    switch (book.licenseType) {
      case "public_domain":
        return lang === "ta" ? "பொது உரிமம் (Public Domain)" : "Public Domain";
      case "cc":
        return "Creative Commons";
      case "original":
        return lang === "ta" ? "சொந்தப் படைப்பு (Original)" : "Original Work";
      case "licensed":
        return lang === "ta" ? "அங்கீகரிக்கப்பட்ட உரிமம்" : "Authorized Licensed";
      case "verify_required":
        return lang === "ta" ? "உரிமை சரிபார்ப்பு தேவை" : "Rights Verification Note";
      default:
        return lang === "ta" ? "உரிம விவரம்" : "License Info";
    }
  })();

  const languageLabel =
    book.language === "en"
      ? lang === "ta"
        ? "ஆங்கிலம் (English)"
        : "English"
      : lang === "ta"
        ? "தமிழ் (Tamil)"
        : "Tamil (தமிழ்)";

  const safeExternalSourceUrl =
    book.sourceUrl && /^https?:\/\//i.test(book.sourceUrl) ? book.sourceUrl : null;
  const safeExternalLicenseUrl =
    book.licenseUrl && /^https?:\/\//i.test(book.licenseUrl) ? book.licenseUrl : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-12 text-slate-100">
      {/* Back Button */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-indigo-400/25 bg-slate-900/70 px-4 py-2 text-xs font-semibold text-indigo-200 backdrop-blur-md transition hover:border-purple-400/55 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{lang === "ta" ? "நூலகத்திற்குத் திரும்பு" : "Back to Library"}</span>
      </button>

      {/* Main Glass Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-[#070d1f] via-[#0f1738] to-[#1a1140] p-6 sm:p-10 shadow-2xl shadow-indigo-950/60">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-purple-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl" />

        <div className="relative z-10 grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Large Cover */}
          <div className="md:col-span-4 flex flex-col items-center gap-4">
            <div className="relative w-full max-w-[270px] overflow-hidden rounded-2xl shadow-2xl shadow-black/70 ring-1 ring-white/15">
              <img
                src={book.coverUrl || "/covers/thirukkural.svg"}
                alt={book.title}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackApplied) {
                    img.dataset.fallbackApplied = "true";
                    img.src = "/covers/thirukkural.svg";
                  }
                }}
                className="aspect-[3/4] w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/60 to-transparent" />
            </div>

            {progress && progress.currentPage > 0 && (
              <div className="w-full max-w-[270px] rounded-xl border border-indigo-400/25 bg-slate-900/75 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-indigo-200">
                  <span>{lang === "ta" ? "வாசிப்பு முன்னேற்றம்" : "Reading Progress"}</span>
                  <span className="font-bold text-white">
                    {lang === "ta" ? `பக் ${progress.currentPage}` : `Page ${progress.currentPage}`}
                    {progress.totalPages ? ` / ${progress.totalPages}` : ""}
                  </span>
                </div>
                {progress.progressPercent ? (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-400 to-purple-400"
                      style={{ width: `${progress.progressPercent}%` }}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* Metadata & Actions */}
          <div className="md:col-span-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              {/* Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-indigo-400/35 bg-indigo-500/20 px-3 py-1 text-xs font-bold text-indigo-100">
                  {categoryLabel}
                </span>

                {isPremium ? (
                  purchased ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {lang === "ta" ? "வாங்கப்பட்டது · சரிபார்க்கப்பட்டது" : "Purchased & Verified"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-xs font-extrabold text-slate-950">
                      <Crown className="h-3.5 w-3.5" />
                      {lang === "ta" ? `பிரீமியம் · ₹${priceNumber}` : `Premium · ₹${priceNumber}`}
                    </span>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    {lang === "ta" ? "இலவசப் புத்தகம் (Free)" : "Free Edition"}
                  </span>
                )}

                <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/35 bg-purple-500/15 px-3 py-1 text-xs font-semibold text-purple-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {licenseBadgeText}
                </span>
              </div>

              <div>
                <h1 className="font-serif text-3xl sm:text-4xl font-extrabold leading-tight text-white">
                  {book.tamilTitle || book.title}
                </h1>
                {book.englishTitle && book.englishTitle !== book.tamilTitle && (
                  <p className="mt-1 text-sm font-medium text-indigo-200">{book.englishTitle}</p>
                )}
              </div>

              <p className="text-sm sm:text-base font-semibold text-purple-200">
                {lang === "ta" ? "ஆசிரியர்: " : "Author: "}
                <span className="text-white">{book.author}</span>
              </p>

              <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                {book.description}
              </p>

              {/* Verified Details Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                    <Globe className="h-3 w-3" />
                    {lang === "ta" ? "மொழி" : "Language"}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-white">{languageLabel}</p>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                    <BookMarked className="h-3 w-3" />
                    {lang === "ta" ? "பக்கங்கள்" : "Pages"}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-white">
                    {book.pageCount
                      ? `${book.pageCount} ${lang === "ta" ? "பக்கங்கள்" : "pages"}`
                      : lang === "ta"
                        ? "சரிபார்க்கப்படவில்லை"
                        : "Not specified"}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                    <Calendar className="h-3 w-3" />
                    {lang === "ta" ? "பதிப்பு / காலம்" : "Publication"}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-white line-clamp-2">
                    {book.publicationInfo ||
                      book.monthYear ||
                      addedDateLabel ||
                      (lang === "ta" ? "செவ்வியல் பதிப்பு" : "Classic edition")}
                  </p>
                </div>

                {book.fileSize && (
                  <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                      {lang === "ta" ? "கோப்பு அளவு" : "File Size"}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-white">{book.fileSize}</p>
                  </div>
                )}

                {addedDateLabel && (
                  <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                      {lang === "ta" ? "சேர்க்கப்பட்ட தேதி" : "Added On"}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-white">{addedDateLabel}</p>
                  </div>
                )}

                {purchased && purchasedDateLabel && (
                  <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/35 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      {lang === "ta" ? "வாங்கிய தேதி" : "Purchased On"}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-emerald-100">{purchasedDateLabel}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                {isLocked ? (
                  <button
                    type="button"
                    onClick={() => void handlePurchase()}
                    disabled={purchasing}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-7 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-amber-900/40 transition hover:brightness-110 disabled:opacity-60"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>
                      {purchasing
                        ? lang === "ta"
                          ? "சரிபார்க்கிறது..."
                          : "Processing..."
                        : lang === "ta"
                          ? `இப்போது வாங்கு · ₹${priceNumber}`
                          : `Buy Now · ₹${priceNumber}`}
                    </span>
                  </button>
                ) : canReadPdf ? (
                  <button
                    type="button"
                    onClick={() => onStartReading(progress?.currentPage || 1)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-7 py-3.5 text-sm font-bold text-white shadow-xl shadow-indigo-900/50 transition hover:brightness-110"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>
                      {progress && progress.currentPage > 1
                        ? lang === "ta"
                          ? `தொடர்ந்து வாசிக்க (பக்கம் ${progress.currentPage})`
                          : `Continue Reading (Page ${progress.currentPage})`
                        : purchased
                          ? lang === "ta"
                            ? "வாங்கிய நூலைப் படிக்க"
                            : "Read Purchased Book"
                          : lang === "ta"
                            ? "இலவசமாகப் படிக்க (PDF)"
                            : "Read Free"}
                    </span>
                  </button>
                ) : canReadChapters ? (
                  <button
                    type="button"
                    onClick={() => onStartReading(1)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 px-7 py-3.5 text-sm font-bold text-white shadow-xl transition hover:brightness-110"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>{lang === "ta" ? "வாசிப்பு வரைவைத் திறக்க" : "Open Study Draft"}</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-blue-400/35 bg-blue-950/50 px-5 py-3 text-xs sm:text-sm font-semibold text-blue-200">
                    <Info className="h-4 w-4 shrink-0" />
                    <span>
                      {lang === "ta"
                        ? "சரிபார்க்கப்பட்ட PDF கோப்பு இன்னும் பதிவேற்றப்படவில்லை"
                        : "Verified PDF edition is not uploaded yet"}
                    </span>
                  </div>
                )}

                {canDownload && onDownloadBook && (
                  <button
                    type="button"
                    onClick={() => onDownloadBook(book)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-indigo-400/35 bg-slate-900/80 px-5 py-3.5 text-xs sm:text-sm font-bold text-indigo-100 transition hover:border-purple-400 hover:bg-slate-800"
                  >
                    <Download className="h-4 w-4" />
                    <span>{lang === "ta" ? "PDF பதிவிறக்கம்" : "Download PDF"}</span>
                  </button>
                )}

                {safeExternalSourceUrl && !hasVerifiedPdf && (
                  <a
                    href={safeExternalSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-5 py-3.5 text-xs sm:text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/25"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>
                      {lang === "ta"
                        ? `அதிகாரப்பூர்வ காப்பகம் (${book.sourceName || "Archive"})`
                        : `Official Archive (${book.sourceName || "Source"})`}
                    </span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={onToggleBookmark}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-2xl border px-5 py-3.5 text-xs sm:text-sm font-bold transition ${
                    isBookmarked
                      ? "border-amber-300 bg-amber-400 text-slate-950 shadow-lg shadow-amber-900/30"
                      : "border-white/20 bg-slate-900/75 text-slate-100 hover:border-purple-400/60 hover:bg-slate-800"
                  }`}
                >
                  <Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`} />
                  <span>
                    {isBookmarked
                      ? lang === "ta"
                        ? "சேமிக்கப்பட்டது"
                        : "Bookmarked"
                      : lang === "ta"
                        ? "குறியிடு"
                        : "Bookmark"}
                  </span>
                </button>
              </div>

              {isLocked && (
                <p className="flex items-center gap-1.5 text-[11px] text-amber-200/80">
                  <Lock className="h-3.5 w-3.5" />
                  <span>
                    {lang === "ta"
                      ? "Razorpay சர்வர் கையொப்பம் மற்றும் தொகை சரிபார்ப்பிற்குப் பிறகே PDF திறக்கப்படும்."
                      : "Paid PDF remains locked until server-side Razorpay signature & amount verification succeeds."}
                  </span>
                </p>
              )}

              {purchaseNotice && (
                <p
                  role="status"
                  className="rounded-xl border border-emerald-400/40 bg-emerald-950/50 p-3 text-xs sm:text-sm text-emerald-200"
                >
                  {purchaseNotice}
                </p>
              )}
              {purchaseError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-400/40 bg-rose-950/50 p-3 text-xs sm:text-sm text-rose-200"
                >
                  {purchaseError}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Licensing, Source & Edition Details */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-indigo-400/20 bg-slate-900/65 p-5 sm:p-6 backdrop-blur-xl space-y-3">
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <span>{lang === "ta" ? "பதிப்புரிமை & உரிம விவரம்" : "Copyright & License Information"}</span>
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
            {book.licenseInformation ||
              (lang === "ta"
                ? "பதிப்புரிமை விவரங்களை மூல வெளியீட்டாளரிடம் சரிபார்க்கவும்."
                : "Verify licensing and edition redistribution rights with the publisher or archive.")}
          </p>
          {book.editionNote && (
            <div className="rounded-xl border border-blue-400/25 bg-blue-950/35 p-3 text-xs leading-relaxed text-blue-100">
              {book.editionNote}
            </div>
          )}
          <div className="flex flex-wrap gap-3 pt-1 text-xs">
            {book.sourceName && (
              <span className="text-slate-400">
                {lang === "ta" ? "மூலம்:" : "Source:"}{" "}
                <strong className="text-indigo-200">{book.sourceName}</strong>
              </span>
            )}
            {safeExternalLicenseUrl && (
              <a
                href={safeExternalLicenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-purple-300 hover:underline"
              >
                <span>{lang === "ta" ? "உரிம இணைப்பு" : "License Link"}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-400/20 bg-slate-900/65 p-5 sm:p-6 backdrop-blur-xl space-y-3">
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-white">
            <FileCheck2 className="h-5 w-5 text-blue-400" />
            <span>{lang === "ta" ? "சிறப்பம்சங்கள் & பதிப்பு விவரம்" : "Highlights & Edition Details"}</span>
          </h2>
          {book.highlights && book.highlights.length > 0 ? (
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
              {book.highlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-purple-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs sm:text-sm text-slate-400">
              {lang === "ta"
                ? "ஆசிரியர், வெளியீட்டு விவரங்கள் மற்றும் உரிமத் தகவல்கள் சரிபார்க்கப்பட்டுள்ளன."
                : "Verified author, publication, and licensing metadata."}
            </p>
          )}
          {book.publisher && (
            <p className="pt-2 border-t border-white/10 text-xs text-slate-400">
              {lang === "ta" ? "வெளியீட்டாளர்:" : "Publisher:"}{" "}
              <span className="text-slate-200">{book.publisher}</span>
            </p>
          )}
          {book.isbn && (
            <p className="text-xs text-slate-400">
              ISBN: <span className="font-mono text-slate-200">{book.isbn}</span>
            </p>
          )}
        </div>
      </section>

      {/* Related Books */}
      {relatedBooks.length > 0 && onSelectBook && (
        <section className="space-y-4">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-white">
            {lang === "ta" ? "தொடர்புடைய நூல்கள்" : "Related Books"}
          </h2>
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {relatedBooks.map((item) => (
              <TamilBookCard
                key={item.id}
                book={item}
                lang={lang}
                isBookmarked={bookmarks.includes(item.id)}
                isPurchased={purchasedBookIds.has(item.id)}
                progress={readingHistory[item.id]}
                onSelect={onSelectBook}
                onToggleBookmark={onToggleBookmark}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
