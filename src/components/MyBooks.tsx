import React, { useMemo, useState } from "react";
import {
  Bookmark,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import type { Book, PurchaseRecord, ReadingHistoryRecord } from "../types";
import type { Language } from "../utils/i18n";
import { getCategoryLabel } from "../data/tamilCategories";
import { formatFirestoreDate, toEpochMs } from "../utils/firestoreDates";

interface MyBooksProps {
  books: Book[];
  bookmarks: string[];
  purchases?: PurchaseRecord[];
  readingHistory?: Record<string, ReadingHistoryRecord>;
  onSelectBook: (bookId: string) => void;
  onRemoveBookmark: (bookId: string) => void;
  isSignedIn?: boolean;
  onSignInClick?: () => void;
  lang: Language;
}

export default function MyBooks({
  books,
  bookmarks,
  purchases = [],
  readingHistory = {},
  onSelectBook,
  onRemoveBookmark,
  isSignedIn = false,
  onSignInClick,
  lang,
}: MyBooksProps) {
  const [activeTab, setActiveTab] = useState<"free" | "purchased">("free");

  const bookmarkedBooks = useMemo(
    () => books.filter((b) => bookmarks.includes(b.id)),
    [books, bookmarks]
  );

  const recentReadEntries = useMemo(() => {
    return Object.values(readingHistory)
      .sort((a, b) => toEpochMs(b.lastReadAt as never) - toEpochMs(a.lastReadAt as never))
      .map((entry) => ({
        entry,
        book: books.find((b) => b.id === entry.bookId),
      }))
      .filter((item): item is { entry: ReadingHistoryRecord; book: Book } => Boolean(item.book));
  }, [readingHistory, books]);

  const verifiedPurchases = useMemo(() => {
    return purchases
      .filter((p) => p.status === "active" || p.paymentStatus === "verified")
      .map((record) => ({
        record,
        book: books.find((b) => b.id === record.bookId),
      }));
  }, [purchases, books]);

  return (
    <div className="space-y-6 rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-[#070d1f] via-[#0e1738] to-[#17123a] p-5 sm:p-8 text-slate-100 shadow-2xl pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-indigo-400/20 pb-5">
        <div>
          <h1 className="flex items-center gap-2 font-serif text-2xl sm:text-3xl font-extrabold text-white">
            <BookMarked className="h-6 w-6 text-purple-300" />
            <span>{lang === "ta" ? "எனது புத்தகங்கள் (My Books)" : "My Books"}</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            {lang === "ta"
              ? "சேமித்த இலவச நூல்கள், வாசிப்பு முன்னேற்றம் மற்றும் சரிபார்க்கப்பட்ட வாங்கிய நூல்கள்."
              : "Your bookmarked free books, live reading progress, and server-verified purchases."}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex rounded-2xl border border-indigo-400/25 bg-slate-950/70 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("free")}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === "free"
                ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-md"
                : "text-slate-300 hover:text-white"
            }`}
          >
            {lang === "ta"
              ? `இலவச நூல்கள் (${bookmarkedBooks.length})`
              : `Free Books (${bookmarkedBooks.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("purchased")}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === "purchased"
                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-md"
                : "text-slate-300 hover:text-white"
            }`}
          >
            {lang === "ta"
              ? `வாங்கிய நூல்கள் (${verifiedPurchases.length})`
              : `Purchased (${verifiedPurchases.length})`}
          </button>
        </div>
      </div>

      {activeTab === "free" ? (
        <div className="space-y-8">
          {/* Recently Read / Reading Progress */}
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-serif text-lg sm:text-xl font-bold text-white">
              <Clock className="h-5 w-5 text-blue-400" />
              <span>
                {lang === "ta"
                  ? `வாசிப்பு முன்னேற்றம் & சமீபத்தியவை (${recentReadEntries.length})`
                  : `Reading Progress & Recently Read (${recentReadEntries.length})`}
              </span>
            </h2>

            {recentReadEntries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-indigo-400/25 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
                {lang === "ta"
                  ? "நீங்கள் இன்னும் எந்த PDF நூலையும் வாசிக்கத் தொடங்கவில்லை. நூலைத் திறந்ததும் உங்கள் வாசிப்பு முன்னேற்றம் தானாகச் சேமிக்கப்படும்."
                  : "No reading history yet. Open any readable PDF to automatically track your page progress."}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {recentReadEntries.map(({ book, entry }) => {
                  const pct =
                    entry.progressPercent ??
                    (entry.totalPages && entry.totalPages > 0
                      ? Math.min(100, Math.round((entry.currentPage / entry.totalPages) * 100))
                      : 0);
                  return (
                    <article
                      key={book.id}
                      className="flex gap-4 rounded-2xl border border-indigo-400/20 bg-slate-900/65 p-4 backdrop-blur-xl transition hover:border-purple-400/50"
                    >
                      <img
                        src={book.coverUrl}
                        alt={book.title}
                        className="h-24 w-16 shrink-0 rounded-lg object-cover ring-1 ring-white/10"
                      />
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <p className="text-[10px] font-bold uppercase text-indigo-300">
                            {getCategoryLabel(book.category || book.genre, lang)}
                          </p>
                          <h3 className="truncate font-serif text-sm font-bold text-white">
                            {book.tamilTitle || book.title}
                          </h3>
                          <p className="truncate text-[11px] text-slate-400">
                            {formatFirestoreDate(entry.lastReadAt as never, lang, true)}
                          </p>
                        </div>
                        <div className="space-y-1.5 pt-2">
                          <div className="flex justify-between text-[10px] font-semibold text-indigo-200">
                            <span>
                              {lang === "ta" ? `பக்கம் ${entry.currentPage}` : `Page ${entry.currentPage}`}
                              {entry.totalPages ? ` / ${entry.totalPages}` : ""}
                            </span>
                            {pct > 0 && <span>{pct}%</span>}
                          </div>
                          {pct > 0 && (
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-blue-400 to-purple-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectBook(book.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-3 py-1.5 text-[11px] font-bold text-white hover:brightness-110"
                          >
                            <BookOpen className="h-3 w-3" />
                            <span>{lang === "ta" ? "தொடர்க" : "Continue"}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Bookmarked Books */}
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-serif text-lg sm:text-xl font-bold text-white">
              <Bookmark className="h-5 w-5 text-amber-300" />
              <span>
                {lang === "ta"
                  ? `சேமித்த புத்தகங்கள் (${bookmarkedBooks.length})`
                  : `Bookmarked Books (${bookmarkedBooks.length})`}
              </span>
            </h2>

            {bookmarkedBooks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-indigo-400/25 bg-slate-900/50 p-10 text-center space-y-2">
                <Bookmark className="mx-auto h-10 w-10 text-indigo-400/60" />
                <p className="font-serif text-base font-bold text-white">
                  {lang === "ta" ? "குறியிடப்பட்ட நூல்கள் இல்லை" : "No bookmarked books yet"}
                </p>
                <p className="text-xs text-slate-400">
                  {lang === "ta"
                    ? "நூலகத்தில் எந்தப் புத்தகத்தின் குறியீடு (Bookmark) பட்டனையும் அழுத்தி இங்கே சேமிக்கலாம்."
                    : "Click the bookmark icon on any book in the library to save it here."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {bookmarkedBooks.map((book) => (
                  <article
                    key={book.id}
                    className="flex gap-4 rounded-2xl border border-indigo-400/20 bg-slate-900/65 p-4 backdrop-blur-xl transition hover:border-purple-400/50"
                  >
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      className="h-24 w-16 shrink-0 rounded-lg object-cover ring-1 ring-white/10"
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-indigo-300">
                          {getCategoryLabel(book.category || book.genre, lang)}
                        </span>
                        <h3 className="truncate font-serif text-sm font-bold text-white">
                          {book.tamilTitle || book.title}
                        </h3>
                        <p className="truncate text-xs text-slate-400">{book.author}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => onSelectBook(book.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-3 py-1.5 text-[11px] font-bold text-white hover:brightness-110"
                        >
                          <BookOpen className="h-3 w-3" />
                          <span>{lang === "ta" ? "திறக்க" : "Open"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark(book.id)}
                          aria-label="Remove bookmark"
                          className="cursor-pointer rounded-lg border border-white/10 p-1.5 text-slate-400 transition hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Purchased Books Section */
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-lg sm:text-xl font-bold text-white">
              <Crown className="h-5 w-5 text-amber-400" />
              <span>
                {lang === "ta" ? "சரிபார்க்கப்பட்ட வாங்கிய நூல்கள்" : "Verified Purchased Books"}
              </span>
            </h2>
          </div>

          {!isSignedIn ? (
            <div className="rounded-2xl border border-amber-400/25 bg-slate-900/65 p-8 text-center space-y-3">
              <ShoppingBag className="mx-auto h-10 w-10 text-amber-300" />
              <p className="font-serif text-base font-bold text-white">
                {lang === "ta"
                  ? "வாங்கிய நூல்களைக் காண கணக்கில் உள்நுழையவும்"
                  : "Sign in to view your purchased books"}
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {lang === "ta"
                  ? "சர்வர் மூலம் சரிபார்க்கப்பட்ட Razorpay கொள்முதல் பதிவுகள் உங்கள் Firebase கணக்குடன் பாதுகாப்பாக இணைக்கப்பட்டுள்ளன."
                  : "Server-verified Razorpay purchase records are securely bound to your signed-in account."}
              </p>
              {onSignInClick && (
                <button
                  type="button"
                  onClick={onSignInClick}
                  className="cursor-pointer rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:brightness-110"
                >
                  {lang === "ta" ? "உள்நுழைக" : "Sign In"}
                </button>
              )}
            </div>
          ) : verifiedPurchases.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-400/30 bg-slate-900/50 p-10 text-center space-y-2">
              <Crown className="mx-auto h-10 w-10 text-amber-400/60" />
              <p className="font-serif text-base font-bold text-white">
                {lang === "ta" ? "இன்னும் வாங்கிய நூல்கள் இல்லை" : "No purchased books yet"}
              </p>
              <p className="text-xs text-slate-400">
                {lang === "ta"
                  ? "வெற்றிகரமான Razorpay சர்வர் சரிபார்ப்பிற்குப் பின் வாங்கிய பிரீமியம் நூல்கள் இங்கே தோன்றும்."
                  : "Only verified Razorpay purchases confirmed by the server appear in this section."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {verifiedPurchases.map(({ record, book }) => (
                <article
                  key={record.id}
                  className="flex gap-4 rounded-2xl border border-emerald-400/25 bg-slate-900/75 p-4 backdrop-blur-xl"
                >
                  <img
                    src={book?.coverUrl || "/covers/thirukkural.svg"}
                    alt={book?.title || record.bookId}
                    className="h-28 w-20 shrink-0 rounded-xl object-cover ring-1 ring-white/10"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        {lang === "ta" ? "சரிபார்க்கப்பட்டது" : record.paymentStatus.toUpperCase()}
                      </span>
                      <h3 className="truncate font-serif text-sm font-bold text-white">
                        {book?.tamilTitle || book?.title || record.bookId}
                      </h3>
                      <p className="text-[11px] text-slate-300">
                        {lang === "ta" ? "தொகை:" : "Amount:"}{" "}
                        <strong>
                          {record.currency} {record.amount}
                        </strong>
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {lang === "ta" ? "வாங்கிய தேதி:" : "Purchased:"}{" "}
                        {formatFirestoreDate(record.verifiedAt as never, lang, true)}
                      </p>
                      {record.razorpayOrderId && (
                        <p className="truncate font-mono text-[10px] text-slate-500">
                          Order: {record.razorpayOrderId}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectBook(record.bookId)}
                      className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-2 text-xs font-bold text-white hover:brightness-110"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>
                        {lang === "ta" ? "வாங்கிய நூலைப் படிக்க" : "Read Purchased Book"}
                      </span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
