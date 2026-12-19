import React from "react";
import {
  Bookmark,
  BookOpen,
  Crown,
  FileCheck2,
  Info,
  Lock,
  ShoppingBag,
  Clock,
} from "lucide-react";
import type { Book, ReadingHistoryRecord } from "../types";
import { getCategoryLabel } from "../data/tamilCategories";
import { formatFirestoreDate } from "../utils/firestoreDates";

interface TamilBookCardProps {
  book: Book;
  lang: "ta" | "en";
  isBookmarked: boolean;
  isPurchased?: boolean;
  progress?: ReadingHistoryRecord;
  onSelect: (bookId: string) => void;
  onToggleBookmark: (bookId: string) => void;
}

export default function TamilBookCard({
  book,
  lang,
  isBookmarked,
  isPurchased = false,
  progress,
  onSelect,
  onToggleBookmark,
}: TamilBookCardProps) {
  const isPremium = Boolean((book.isPaid || book.isFree === false || book.bookType === "premium") && Number(book.numericPrice ?? book.price ?? 0) > 0);
  const priceNumber = Number(book.numericPrice ?? book.price ?? 0);
  const hasVerifiedPdf = Boolean(
    book.hasVerifiedPdf ||
      (book.pdfUrl && book.pdfUrl.trim().length > 0) ||
      (book.pdfStoragePath && book.pdfStoragePath.trim().length > 0) ||
      (book.storagePath && book.storagePath.trim().length > 0)
  );
  const categoryLabel = getCategoryLabel(book.category || book.genre, lang);
  const canRead = hasVerifiedPdf && (!isPremium || isPurchased);
  const progressPercent =
    progress?.progressPercent ??
    (progress?.totalPages && progress.totalPages > 0
      ? Math.min(100, Math.round((progress.currentPage / progress.totalPages) * 100))
      : 0);
  const createdLabel = book.createdAt ? formatFirestoreDate(book.createdAt as never, lang) : null;

  return (
    <article
      onClick={() => onSelect(book.id)}
      className="group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-indigo-400/20 bg-slate-900/65 p-3.5 text-slate-100 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-purple-400/55 hover:bg-slate-900/90 hover:shadow-2xl hover:shadow-indigo-950/60"
    >
      {/* Top gradient glow */}
      <div className="pointer-events-none absolute -top-12 -right-12 h-28 w-28 rounded-full bg-purple-500/15 blur-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      {/* Book Cover Container */}
      <div className="relative mb-3.5 aspect-[3/4] w-full overflow-hidden rounded-xl bg-slate-950 shadow-lg shadow-black/50 ring-1 ring-white/10">
        <img
          src={book.coverUrl || "/covers/thirukkural.svg"}
          alt={book.title}
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = "true";
              img.src = "/covers/thirukkural.svg";
            }
          }}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Realistic spine shading */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/55 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />

        {/* Status Badge (Top Left) */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {isPremium ? (
            isPurchased ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-950/85 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 backdrop-blur-md">
                <FileCheck2 className="h-3 w-3" />
                {lang === "ta" ? "வாங்கப்பட்டது" : "Purchased"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-gradient-to-r from-amber-500/90 to-orange-500/90 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950 shadow-md">
                <Crown className="h-3 w-3" />
                ₹{priceNumber}
              </span>
            )
          ) : hasVerifiedPdf ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-slate-950/85 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 backdrop-blur-md">
              <FileCheck2 className="h-3 w-3" />
              {lang === "ta" ? "இலவச PDF" : "Free PDF"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-400/35 bg-slate-950/85 px-2.5 py-0.5 text-[10px] font-semibold text-blue-200 backdrop-blur-md">
              <Info className="h-3 w-3" />
              {lang === "ta" ? "PDF நிலுவையில்" : "PDF Pending"}
            </span>
          )}
        </div>

        {/* Bookmark Button (Top Right) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleBookmark(book.id);
          }}
          aria-label={isBookmarked ? "Remove bookmark" : "Bookmark book"}
          title={
            isBookmarked
              ? lang === "ta"
                ? "குறியீட்டை நீக்கு"
                : "Remove bookmark"
              : lang === "ta"
                ? "நூலைச் சேமி"
                : "Save to bookmarks"
          }
          className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all cursor-pointer ${
            isBookmarked
              ? "border-amber-300 bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/30"
              : "border-white/20 bg-slate-950/65 text-slate-200 hover:border-purple-300 hover:bg-purple-600/80 hover:text-white"
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? "fill-current" : ""}`} />
        </button>

        {/* Bottom Metadata Overlay */}
        <div className="absolute right-2.5 bottom-2 left-2.5 flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-200">
          <span className="truncate rounded-md bg-slate-950/75 px-2 py-0.5 text-indigo-200 backdrop-blur-sm">
            {categoryLabel}
          </span>
          {book.pageCount && (
            <span className="shrink-0 rounded-md bg-slate-950/75 px-1.5 py-0.5 text-slate-300 backdrop-blur-sm">
              {book.pageCount} {lang === "ta" ? "பக்" : "p"}
            </span>
          )}
        </div>
      </div>

      {/* Text Content */}
      <div className="flex flex-1 flex-col justify-between space-y-3">
        <div className="space-y-1.5">
          <h3 className="line-clamp-2 font-serif text-sm font-bold leading-snug text-white transition-colors group-hover:text-purple-200">
            {lang === "ta" ? book.tamilTitle || book.title : book.englishTitle || book.title}
          </h3>
          <p className="truncate text-xs font-medium text-indigo-300/90">{book.author}</p>
          <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-400">
            {book.description}
          </p>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-white/10">
          {/* Real persisted reading progress */}
          {progress && progress.currentPage > 0 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-semibold text-indigo-200">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-purple-300" />
                  {lang === "ta" ? `பக்கம் ${progress.currentPage}` : `Page ${progress.currentPage}`}
                  {progress.totalPages ? ` / ${progress.totalPages}` : ""}
                </span>
                {progressPercent > 0 && <span>{progressPercent}%</span>}
              </div>
              {progressPercent > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Timestamp badge if from Firestore */}
          {createdLabel && !progress && (
            <p className="text-[10px] text-slate-500">
              {lang === "ta" ? "சேர்க்கப்பட்டது:" : "Added:"} {createdLabel}
            </p>
          )}

          {/* Honest Action Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(book.id);
            }}
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
              isPremium && !isPurchased
                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-lg shadow-amber-900/30 hover:brightness-110"
                : canRead
                  ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-900/40 hover:brightness-110"
                  : "border border-indigo-400/30 bg-slate-800/80 text-indigo-200 hover:border-purple-400/60 hover:bg-indigo-950/70"
            }`}
          >
            {isPremium && !isPurchased ? (
              <>
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{lang === "ta" ? `வாங்கு · ₹${priceNumber}` : `Buy Now · ₹${priceNumber}`}</span>
              </>
            ) : canRead ? (
              <>
                <BookOpen className="h-3.5 w-3.5" />
                <span>
                  {isPurchased
                    ? lang === "ta"
                      ? "வாங்கிய நூலைப் படிக்க"
                      : "Read Purchased"
                    : lang === "ta"
                      ? "இலவசமாகப் படிக்க"
                      : "Read Free"}
                </span>
              </>
            ) : isPremium ? (
              <>
                <Lock className="h-3.5 w-3.5" />
                <span>{lang === "ta" ? "விவரம் காண்க" : "View Details"}</span>
              </>
            ) : (
              <>
                <Info className="h-3.5 w-3.5" />
                <span>{lang === "ta" ? "விவரம் & காப்பகம்" : "Details & Archive"}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
