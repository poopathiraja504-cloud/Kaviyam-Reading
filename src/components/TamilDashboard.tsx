import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Crown,
  Filter,
  Flame,
  Clock,
  Library as LibraryIcon,
  Search,
  ShieldCheck,
  Sparkles,
  ChevronRight,
  Bookmark,
  FileCheck2,
  X,
  ArrowRight,
} from "lucide-react";
import type { Book, ReadingHistoryRecord } from "../types";
import type { Language } from "../utils/i18n";
import { TAMIL_CATEGORIES, normalizeCategoryId } from "../data/tamilCategories";
import { toEpochMs } from "../utils/firestoreDates";
import TamilBookCard from "./TamilBookCard";

interface TamilDashboardProps {
  books: Book[];
  onSelectBook: (bookId: string) => void;
  bookmarks: string[];
  onToggleBookmark: (bookId: string) => void;
  onAddCustomBook?: (newBook: Book) => void;
  onViewAllBooks?: () => void;
  purchasedBookIds?: Set<string>;
  readingHistory?: Record<string, ReadingHistoryRecord>;
  lang: Language;
}

type CollectionFilter =
  | "all"
  | "featured"
  | "popular"
  | "recent"
  | "free"
  | "premium"
  | "pdf";

const PAGE_SIZE = 12;

export default function TamilDashboard({
  books,
  onSelectBook,
  bookmarks,
  onToggleBookmark,
  onAddCustomBook,
  onViewAllBooks,
  purchasedBookIds = new Set(),
  readingHistory = {},
  lang,
}: TamilDashboardProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [activeFilter, setActiveFilter] = useState<CollectionFilter>("all");
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [showAiDrawer, setShowAiDrawer] = useState(false);

  // Preserved optional AI ingestion state (kept separate from verified catalog)
  const [ingestName, setIngestName] = useState("");
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);

  const isPremiumBook = (book: Book) =>
    Boolean(
      (book.isPaid || book.isFree === false || book.bookType === "premium") &&
        Number(book.numericPrice ?? book.price ?? 0) > 0
    );

  const hasReadablePdf = (book: Book) =>
    Boolean(
      book.hasVerifiedPdf ||
        (book.pdfUrl && book.pdfUrl.trim().length > 0) ||
        (book.pdfStoragePath && book.pdfStoragePath.trim().length > 0) ||
        (book.storagePath && book.storagePath.trim().length > 0)
    );

  const stats = useMemo(() => {
    const freeCount = books.filter((b) => !isPremiumBook(b)).length;
    const premiumCount = books.filter((b) => isPremiumBook(b)).length;
    const pdfCount = books.filter((b) => hasReadablePdf(b)).length;
    const featuredCount = books.filter((b) => b.featured).length;
    return {
      total: books.length,
      freeCount,
      premiumCount,
      pdfCount,
      featuredCount,
      bookmarksCount: bookmarks.length,
    };
  }, [books, bookmarks.length]);

  const premiumBooks = useMemo(
    () => books.filter((b) => isPremiumBook(b)),
    [books]
  );

  const recentlyReadBooks = useMemo(() => {
    return Object.values(readingHistory)
      .sort((a, b) => toEpochMs(b.lastReadAt as never) - toEpochMs(a.lastReadAt as never))
      .map((entry) => ({
        entry,
        book: books.find((b) => b.id === entry.bookId),
      }))
      .filter((item): item is { entry: ReadingHistoryRecord; book: Book } => Boolean(item.book))
      .slice(0, 4);
  }, [readingHistory, books]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    TAMIL_CATEGORIES.forEach((c) => {
      counts[c.id] = 0;
    });
    books.forEach((book) => {
      const primary = normalizeCategoryId(book.category || book.genre);
      const ids = new Set([
        primary,
        ...(Array.isArray(book.categoryIds) ? book.categoryIds.map(normalizeCategoryId) : []),
      ]);
      ids.forEach((id) => {
        counts[id] = (counts[id] || 0) + 1;
      });
    });
    return counts;
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matches = books.filter((book) => {
      if (q) {
        const haystack = [
          book.title,
          book.tamilTitle,
          book.englishTitle,
          book.author,
          book.description,
          book.category,
          book.genre,
          ...(book.tags || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (selectedCategory !== "all") {
        const bookCats = new Set([
          normalizeCategoryId(book.category || book.genre),
          ...(Array.isArray(book.categoryIds) ? book.categoryIds.map(normalizeCategoryId) : []),
        ]);
        if (!bookCats.has(selectedCategory)) return false;
      }

      switch (activeFilter) {
        case "featured":
          return Boolean(book.featured);
        case "free":
          return !isPremiumBook(book);
        case "premium":
          return isPremiumBook(book);
        case "pdf":
          return hasReadablePdf(book);
        default:
          return true;
      }
    });

    if (activeFilter === "popular") {
      return [...matches].sort(
        (a, b) => (b.popularity ?? 0) - (a.popularity ?? 0) || (b.rating ?? 0) - (a.rating ?? 0)
      );
    }
    if (activeFilter === "recent") {
      return [...matches].sort((a, b) => {
        const bTime = toEpochMs((b.createdAt ?? b.publishedAt) as never);
        const aTime = toEpochMs((a.createdAt ?? a.publishedAt) as never);
        if (bTime !== aTime) return bTime - aTime;
        return hasReadablePdf(b) === hasReadablePdf(a) ? 0 : hasReadablePdf(b) ? 1 : -1;
      });
    }
    if (activeFilter === "featured") {
      return [...matches].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
    }

    // Default: readable PDFs first, then featured & popular
    return [...matches].sort((a, b) => {
      const aPdf = hasReadablePdf(a) ? 1 : 0;
      const bPdf = hasReadablePdf(b) ? 1 : 0;
      if (aPdf !== bPdf) return bPdf - aPdf;
      const aFeat = a.featured ? 1 : 0;
      const bFeat = b.featured ? 1 : 0;
      if (aFeat !== bFeat) return bFeat - aFeat;
      return (b.popularity ?? 0) - (a.popularity ?? 0);
    });
  }, [books, searchQuery, selectedCategory, activeFilter]);

  const visibleBooks = filteredBooks.slice(0, visibleCount);
  const hasMore = filteredBooks.length > visibleCount;

  const handleFilterChange = (filter: CollectionFilter) => {
    setActiveFilter(filter);
    setVisibleCount(PAGE_SIZE);
  };

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    setVisibleCount(PAGE_SIZE);
  };

  const handleIngestBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingestName.trim() || !onAddCustomBook) return;
    setIsIngesting(true);
    setIngestError(null);
    try {
      const response = await fetch("/api/gemini/ingest-book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookName: ingestName }),
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || "Failed to compile requested draft.");
      }
      const newBook: Book = {
        id: `ingested-${Date.now()}`,
        title: data.title || ingestName,
        author: data.author || "AI Draft Reference",
        description: data.description || `AI-assisted reading draft for ${ingestName}.`,
        coverUrl: "/covers/thirukkural.svg",
        genre: data.genre || "தமிழ் இலக்கியம்",
        category: "tamil-literature",
        rating: 0,
        ratingCount: 0,
        chapters: data.chapters || [],
        reviews: [],
        isCustomAI: true,
        isFree: true,
        bookType: "free",
        hasVerifiedPdf: false,
      };
      onAddCustomBook(newBook);
      onSelectBook(newBook.id);
      setIngestName("");
      setShowAiDrawer(false);
    } catch (err) {
      setIngestError(err instanceof Error ? err.message : "Could not retrieve the draft.");
    } finally {
      setIsIngesting(false);
    }
  };

  const filterTabs: Array<{ id: CollectionFilter; labelTa: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "all", labelTa: "அனைத்து நூல்கள்", labelEn: "All Books", icon: LibraryIcon },
    { id: "pdf", labelTa: "வாசிக்க PDF", labelEn: "Readable PDFs", icon: FileCheck2 },
    { id: "featured", labelTa: "சிறப்பு நூல்கள்", labelEn: "Featured", icon: Sparkles },
    { id: "popular", labelTa: "பிரபலமானவை", labelEn: "Popular", icon: Flame },
    { id: "recent", labelTa: "சமீபத்தியவை", labelEn: "Recently Added", icon: Clock },
    { id: "free", labelTa: "இலவச நூல்கள்", labelEn: "Free Books", icon: BookOpen },
    { id: "premium", labelTa: "பிரீமியம்", labelEn: "Premium", icon: Crown },
  ];

  return (
    <div className="space-y-8 rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-[#070d1f] via-[#0d1636] to-[#17123a] p-5 sm:p-8 text-slate-100 shadow-2xl shadow-indigo-950/50 pb-12">
      {/* Header Row */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-indigo-400/20 pb-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/35 bg-purple-500/15 px-3 py-1 text-[11px] font-bold text-purple-200">
            <BookOpen className="h-3.5 w-3.5 text-blue-300" />
            <span>
              {lang === "ta"
                ? "தமிழ் டிஜிட்டல் வேர்ல்ட் · அதிகாரப்பூர்வ பட்டியல்"
                : "Tamil Digital World · Verified Catalog"}
            </span>
          </div>
          <h2 className="font-serif text-2xl sm:text-4xl font-extrabold tracking-tight">
            <span className="text-white">தமிழ் டிஜிட்டல் நூலகம்</span>
            <span className="block sm:inline sm:ml-3 bg-gradient-to-r from-blue-300 via-indigo-200 to-purple-300 bg-clip-text text-transparent text-lg sm:text-2xl font-bold">
              Tamil Digital Library
            </span>
          </h2>
          <p className="max-w-2xl text-xs sm:text-sm text-slate-300">
            {lang === "ta"
              ? "12 பிரிவுகளில் பொது உரிமத் தமிழ் நூல்கள், உள்ளூர் PDF வாசிப்பு மற்றும் அங்கீகரிக்கப்பட்ட பிரீமியம் புத்தக அங்காடி."
              : "Browse verified public-domain Tamil works across 12 categories with integrated PDF reading and server-verified premium purchases."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onAddCustomBook && (
            <button
              type="button"
              onClick={() => setShowAiDrawer((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-indigo-200 backdrop-blur-md transition hover:border-purple-400/60 hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>{lang === "ta" ? "AI வரைவு" : "AI Draft"}</span>
            </button>
          )}
          {onViewAllBooks && (
            <button
              type="button"
              onClick={onViewAllBooks}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-indigo-900/40 transition hover:brightness-110"
            >
              <span>{lang === "ta" ? "அனைத்து நூல்களையும் காண்க" : "View All Books"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <section className="rounded-2xl border border-violet-300/20 bg-slate-950/45 p-4 sm:p-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300">{lang === "ta" ? "தமிழ் உலகம்" : "Tamil Digital World"}</p>
            <h3 className="mt-1 text-lg font-black text-white">{lang === "ta" ? "தமிழ் காணொளி உலகம்" : "Tamil Video World"}</h3>
          </div>
          <a href="/tamil-videos" className="shrink-0 rounded-lg border border-violet-300/20 px-3 py-2 text-xs font-bold text-violet-200 hover:bg-violet-500/10">{lang === "ta" ? "அனைத்து காணொளிகள்" : "View All Videos"}</a>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Literature", "இலக்கியம்"], ["Ponniyin Selvan", "பொன்னியின் செல்வன்"], ["History", "வரலாறு"],
            ["Culture", "கலாசாரம்"], ["Politics", "அரசியல் வரலாறு"], ["Latest", "சமீபத்தியவை"],
          ].map(([en, ta]) => (
            <a key={en} href="/tamil-videos" className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-4 text-center text-xs font-bold text-slate-200 transition hover:-translate-y-0.5 hover:border-violet-300/30 hover:text-white">
              {lang === "ta" ? ta : en}
            </a>
          ))}
        </div>
        <a href="/tamil-shorts" className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-violet-300 hover:text-violet-200">{lang === "ta" ? "தமிழ் Shorts பார்க்க" : "Watch Tamil Shorts"}<ArrowRight className="h-3.5 w-3.5" /></a>
      </section>

      {/* Collapsible Legacy AI Draft Helper (never mixed with verified store records) */}
      {showAiDrawer && onAddCustomBook && (
        <form
          onSubmit={handleIngestBook}
          className="rounded-2xl border border-purple-400/30 bg-slate-900/80 p-4 backdrop-blur-md space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-purple-200">
              {lang === "ta"
                ? "AI வாசிப்பு வரைவு உருவாக்கி (சரிபார்க்கப்பட்ட PDF அல்ல)"
                : "AI Study Draft Helper (Not a verified published PDF)"}
            </p>
            <button
              type="button"
              onClick={() => setShowAiDrawer(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={ingestName}
              onChange={(e) => setIngestName(e.target.value)}
              placeholder={lang === "ta" ? "தமிழ் நூலின் பெயர் உள்ளிடுக..." : "Enter Tamil book title..."}
              className="flex-1 rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isIngesting}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isIngesting ? (lang === "ta" ? "உருவாக்குகிறது..." : "Generating...") : lang === "ta" ? "உருவாக்கு" : "Create Draft"}
            </button>
          </div>
          {ingestError && <p className="text-xs text-rose-300">{ingestError}</p>}
        </form>
      )}

      {/* Honest Live Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-indigo-400/20 bg-slate-900/55 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between text-indigo-300 mb-2">
            <span className="text-[11px] font-semibold">
              {lang === "ta" ? "மொத்த நூல்கள்" : "Total Books"}
            </span>
            <LibraryIcon className="h-4 w-4 text-blue-400" />
          </div>
          <p className="font-serif text-2xl font-extrabold text-white">{stats.total}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">
            {lang === "ta" ? `${stats.freeCount} இலவச நூல்கள்` : `${stats.freeCount} free titles`}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-400/20 bg-slate-900/55 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between text-emerald-300 mb-2">
            <span className="text-[11px] font-semibold">
              {lang === "ta" ? "வாசிக்கத் தயார் PDF" : "Readable PDFs"}
            </span>
            <FileCheck2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="font-serif text-2xl font-extrabold text-emerald-300">{stats.pdfCount}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">
            {lang === "ta" ? "PDF.js வாசிப்பானில் தயார்" : "Ready in PDF reader"}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-400/20 bg-slate-900/55 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between text-amber-300 mb-2">
            <span className="text-[11px] font-semibold">
              {lang === "ta" ? "பிரீமியம் நூல்கள்" : "Premium Books"}
            </span>
            <Crown className="h-4 w-4 text-amber-400" />
          </div>
          <p className="font-serif text-2xl font-extrabold text-amber-300">{stats.premiumCount}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">
            {lang === "ta" ? "Razorpay சரிபார்ப்பு" : "Razorpay verified"}
          </p>
        </div>

        <div className="rounded-2xl border border-purple-400/20 bg-slate-900/55 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between text-purple-300 mb-2">
            <span className="text-[11px] font-semibold">
              {lang === "ta" ? "என் குறியீடுகள்" : "My Bookmarks"}
            </span>
            <Bookmark className="h-4 w-4 text-purple-400" />
          </div>
          <p className="font-serif text-2xl font-extrabold text-purple-200">{stats.bookmarksCount}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">
            {lang === "ta" ? `${TAMIL_CATEGORIES.length} பிரிவுகள்` : `${TAMIL_CATEGORIES.length} categories`}
          </p>
        </div>
      </div>

      {/* Continue Reading Row (shown only when real reading history exists) */}
      {recentlyReadBooks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-white">
              <Clock className="h-4 w-4 text-blue-400" />
              <span>{lang === "ta" ? "தொடர்ந்து வாசிக்க (சமீபத்தியவை)" : "Continue Reading"}</span>
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {recentlyReadBooks.map(({ book, entry }) => {
              const pct =
                entry.progressPercent ??
                (entry.totalPages && entry.totalPages > 0
                  ? Math.min(100, Math.round((entry.currentPage / entry.totalPages) * 100))
                  : 0);
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => onSelectBook(book.id)}
                  className="flex cursor-pointer items-center gap-3 rounded-2xl border border-indigo-400/20 bg-slate-900/70 p-3 text-left transition hover:border-purple-400/50 hover:bg-slate-800/80"
                >
                  <img
                    src={book.coverUrl}
                    alt={book.title}
                    className="h-16 w-12 shrink-0 rounded-lg object-cover ring-1 ring-white/10"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate font-serif text-xs font-bold text-white">{book.tamilTitle || book.title}</p>
                    <p className="text-[10px] text-indigo-300">
                      {lang === "ta" ? `பக்கம் ${entry.currentPage}` : `Page ${entry.currentPage}`}
                      {entry.totalPages ? ` / ${entry.totalPages}` : ""}
                    </p>
                    {pct > 0 && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-400 to-purple-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Filter Controls */}
      <div className="space-y-4 rounded-2xl border border-indigo-400/20 bg-slate-900/55 p-4 backdrop-blur-xl">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-300" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder={
                lang === "ta"
                  ? "புத்தகப் பெயர், ஆசிரியர் அல்லது பிரிவைத் தேடுக... (எ.கா. திருக்குறள், சங்க இலக்கியம்)"
                  : "Search by Tamil title, author, or category..."
              }
              className="w-full rounded-xl border border-indigo-400/25 bg-slate-950/75 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {(selectedCategory !== "all" || activeFilter !== "all" || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("all");
                setActiveFilter("all");
                setVisibleCount(PAGE_SIZE);
              }}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <X className="h-3.5 w-3.5" />
              <span>{lang === "ta" ? "வடிகட்டி அழி" : "Reset Filters"}</span>
            </button>
          )}
        </div>

        {/* Quick Collection Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {filterTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterChange(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-900/50"
                    : "border border-indigo-400/20 bg-slate-950/60 text-slate-300 hover:border-purple-400/45 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{lang === "ta" ? tab.labelTa : tab.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* 12 Tamil Categories Filter Row */}
        <div className="space-y-2 pt-2 border-t border-white/10">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
            <Filter className="h-3.5 w-3.5" />
            <span>
              {lang === "ta" ? "12 தமிழ் நூல் பிரிவுகள்" : "12 Tamil Book Categories"}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleCategoryChange("all")}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                selectedCategory === "all"
                  ? "bg-purple-500 text-white shadow-md shadow-purple-900/40"
                  : "border border-white/10 bg-slate-950/60 text-slate-300 hover:border-indigo-400/40 hover:text-white"
              }`}
            >
              {lang === "ta" ? `அனைத்தும் (${books.length})` : `All (${books.length})`}
            </button>
            {TAMIL_CATEGORIES.map((category) => {
              const active = selectedCategory === category.id;
              const count = categoryCounts[category.id] || 0;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => handleCategoryChange(category.id)}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-md shadow-purple-900/40"
                      : "border border-white/10 bg-slate-950/60 text-slate-300 hover:border-purple-400/40 hover:text-white"
                  }`}
                >
                  {lang === "ta" ? category.tamilName : category.englishName}
                  <span className="ml-1.5 text-[10px] opacity-75">({count})</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Books Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-xl font-bold text-white">
            {selectedCategory === "all"
              ? lang === "ta"
                ? "நூல் தொகுப்பு"
                : "Book Collection"
              : lang === "ta"
                ? TAMIL_CATEGORIES.find((c) => c.id === selectedCategory)?.tamilName
                : TAMIL_CATEGORIES.find((c) => c.id === selectedCategory)?.englishName}
            <span className="ml-2 text-sm font-sans font-semibold text-indigo-300">
              ({filteredBooks.length})
            </span>
          </h3>
          <span className="text-xs text-slate-400">
            {lang === "ta"
              ? `${visibleBooks.length} / ${filteredBooks.length} காட்டப்படுகிறது`
              : `Showing ${visibleBooks.length} of ${filteredBooks.length}`}
          </span>
        </div>

        {visibleBooks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-indigo-400/30 bg-slate-900/50 p-10 text-center space-y-3">
            <BookOpen className="mx-auto h-10 w-10 text-indigo-400/70" />
            <p className="font-serif text-base font-bold text-white">
              {lang === "ta"
                ? "தேர்ந்தெடுத்த வடிகட்டிக்குப் பொருந்தும் நூல்கள் இல்லை"
                : "No books match the current search or filter."}
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {activeFilter === "premium"
                ? lang === "ta"
                  ? "அங்கீகரிக்கப்பட்ட விலையுடைய பிரீமியம் நூல்கள் Firestore-இல் வெளியிடப்பட்ட பிறகே இங்கே தோன்றும்."
                  : "Authorized paid books appear here once published in Firestore with verified pricing and rights."
                : lang === "ta"
                  ? "வேறொரு பிரிவைத் தேர்ந்தெடுக்கவும் அல்லது தேடல் சொல்லை மாற்றவும்."
                  : "Try clearing the search query or selecting another category."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {visibleBooks.map((book) => (
              <TamilBookCard
                key={book.id}
                book={book}
                lang={lang}
                isBookmarked={bookmarks.includes(book.id)}
                isPurchased={purchasedBookIds.has(book.id)}
                progress={readingHistory[book.id]}
                onSelect={onSelectBook}
                onToggleBookmark={onToggleBookmark}
              />
            ))}
          </div>
        )}

        {/* Load More Pagination */}
        {hasMore && (
          <div className="flex justify-center pt-4">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-indigo-400/35 bg-slate-900/80 px-6 py-3 text-xs sm:text-sm font-bold text-indigo-100 backdrop-blur-md transition hover:border-purple-400 hover:bg-indigo-950/80"
            >
              <span>
                {lang === "ta"
                  ? `மேலும் நூல்கள் காண்க (${filteredBooks.length - visibleCount})`
                  : `Load More Books (${filteredBooks.length - visibleCount} remaining)`}
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      {/* Separate Premium Tamil Book Store Section */}
      <section className="rounded-3xl border border-amber-400/25 bg-gradient-to-br from-[#141133] via-[#1c133b] to-[#0f172a] p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300">
              <Crown className="h-3.5 w-3.5" />
              <span>
                {lang === "ta" ? "பிரீமியம் தமிழ் புத்தக அங்காடி" : "Premium Tamil Book Store"}
              </span>
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-white">
              {lang === "ta"
                ? "அங்கீகரிக்கப்பட்ட பிரீமியம் பதிப்புகள்"
                : "Authorized Premium Editions"}
            </h3>
            <p className="text-xs text-slate-300">
              {lang === "ta"
                ? "Razorpay சர்வர்-சைடு கையொப்ப சரிபார்ப்பிற்குப் பிறகே கட்டண நூல்கள் திறக்கப்படும்."
                : "Paid editions are unlocked strictly after server-side Razorpay signature and amount verification."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            <span>{lang === "ta" ? "பாதுகாப்பான கட்டணம்" : "Server-Verified Payments"}</span>
          </span>
        </div>

        {premiumBooks.length > 0 ? (
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {premiumBooks.map((book) => (
              <TamilBookCard
                key={book.id}
                book={book}
                lang={lang}
                isBookmarked={bookmarks.includes(book.id)}
                isPurchased={purchasedBookIds.has(book.id)}
                progress={readingHistory[book.id]}
                onSelect={onSelectBook}
                onToggleBookmark={onToggleBookmark}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-amber-400/20 bg-slate-950/55 p-6 text-center space-y-2">
            <Crown className="mx-auto h-8 w-8 text-amber-300/80" />
            <p className="font-serif text-sm sm:text-base font-bold text-white">
              {lang === "ta"
                ? "தற்போது கட்டண நூல்கள் எதுவும் வெளியிடப்படவில்லை"
                : "No premium paid books are currently published."}
            </p>
            <p className="text-xs text-slate-400 max-w-xl mx-auto leading-relaxed">
              {lang === "ta"
                ? "போலி விலைகள் அல்லது உரிமையற்ற புத்தகங்களை நாங்கள் பட்டியலிடுவதில்லை. விற்பனை உரிமமும் உண்மையான விலையும் உறுதிசெய்யப்பட்ட பிரீமியம் நூலை Firestore `books` தொகுப்பில் (`isFree: false`, `price`, `isPublished: true`, `createdAt: serverTimestamp()`) சேர்த்தவுடன் தானாக இங்கே தோன்றும்."
                : "To keep the store honest and legally compliant, no placeholder paid books are listed. Add an authorized book via `scripts/add-book.mjs` or Firestore (`isFree: false`, `price > 0`, `isPublished: true`, `createdAt: serverTimestamp()`) to activate live Razorpay purchasing."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
