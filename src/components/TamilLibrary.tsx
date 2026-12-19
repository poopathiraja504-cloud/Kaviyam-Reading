import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Search,
  Globe,
  ExternalLink,
  Layers,
  ChevronRight,
  X,
  Crown,
  FileCheck2,
  Library as LibraryIcon,
} from "lucide-react";
import type { Book, ReadingHistoryRecord } from "../types";
import type { Language } from "../utils/i18n";
import { TAMIL_CATEGORIES, normalizeCategoryId } from "../data/tamilCategories";
import { toEpochMs } from "../utils/firestoreDates";
import TamilBookCard from "./TamilBookCard";

interface TamilLibraryProps {
  books: Book[];
  onSelectBook: (bookId: string) => void;
  bookmarks: string[];
  onToggleBookmark: (bookId: string) => void;
  onAddCustomBook?: (newBook: Book) => void;
  purchasedBookIds?: Set<string>;
  readingHistory?: Record<string, ReadingHistoryRecord>;
  lang: Language;
  externalCategory?: string;
  onCategoryChange?: (cat: string) => void;
}

const PAGE_SIZE = 12;

export default function TamilLibrary({
  books,
  onSelectBook,
  bookmarks,
  onToggleBookmark,
  purchasedBookIds = new Set(),
  readingHistory = {},
  lang,
  externalCategory,
  onCategoryChange,
}: TamilLibraryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [localCategory, setLocalCategory] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "free" | "premium" | "pdf" | "recent">("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const activeCategory = externalCategory ? (externalCategory === "all" ? "all" : normalizeCategoryId(externalCategory)) : localCategory;

  const setCategory = (cat: string) => {
    setLocalCategory(cat);
    onCategoryChange?.(cat);
    setVisibleCount(PAGE_SIZE);
  };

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

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = books.filter((book) => {
      if (q) {
        const hay = [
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
        if (!hay.includes(q)) return false;
      }

      if (activeCategory !== "all") {
        const cats = new Set([
          normalizeCategoryId(book.category || book.genre),
          ...(Array.isArray(book.categoryIds) ? book.categoryIds.map(normalizeCategoryId) : []),
        ]);
        if (!cats.has(activeCategory)) return false;
      }

      if (typeFilter === "free") return !isPremiumBook(book);
      if (typeFilter === "premium") return isPremiumBook(book);
      if (typeFilter === "pdf") return hasReadablePdf(book);
      return true;
    });

    if (typeFilter === "recent") {
      return [...list].sort(
        (a, b) =>
          toEpochMs((b.createdAt ?? b.publishedAt) as never) -
          toEpochMs((a.createdAt ?? a.publishedAt) as never)
      );
    }

    return [...list].sort((a, b) => {
      const aPdf = hasReadablePdf(a) ? 1 : 0;
      const bPdf = hasReadablePdf(b) ? 1 : 0;
      if (aPdf !== bPdf) return bPdf - aPdf;
      return (b.popularity ?? 0) - (a.popularity ?? 0);
    });
  }, [books, searchQuery, activeCategory, typeFilter]);

  const visibleBooks = filteredBooks.slice(0, visibleCount);
  const hasMore = filteredBooks.length > visibleCount;

  const onlineArchives = [
    {
      title: "Project Madurai (மதுரைத் திட்டம்)",
      domain: "projectmadurai.org",
      url: "https://www.projectmadurai.org/",
      desc:
        lang === "ta"
          ? "சங்க இலக்கியம் முதல் தற்கால படைப்புகள் வரையிலான இலவச பொது உரிம மின்னூல் காப்பகம்."
          : "Open voluntary electronic library of public-domain Tamil literary classics.",
    },
    {
      title: "Tamil Digital Library (தமிழ் இணையக் கல்விக்கழகம்)",
      domain: "tamildigitallibrary.in",
      url: "https://tamildigitallibrary.in/",
      desc:
        lang === "ta"
          ? "அரிய தமிழ் ஏட்டுச்சுவடிகள், பழைய பதிப்புகள் மற்றும் ஆய்வு நூல்களின் அதிகாரப்பூர்வ டிஜிட்டல் காப்பகம்."
          : "Official digitized archive of rare Tamil manuscripts, historical editions, and periodicals.",
    },
    {
      title: "Free Tamil Ebooks (கணியம் அறக்கட்டளை)",
      domain: "freetamilebooks.com",
      url: "https://freetamilebooks.com/",
      desc:
        lang === "ta"
          ? "Creative Commons உரிமத்தின் கீழ் வெளியிடப்படும் நவீன மற்றும் கல்வித் தமிழ் மின்னூல்கள்."
          : "Creative Commons licensed contemporary and educational Tamil ebooks.",
    },
  ];

  return (
    <div className="space-y-8 rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-[#070d1f] via-[#0e1738] to-[#17123a] p-5 sm:p-8 text-slate-100 shadow-2xl pb-12">
      {/* Banner */}
      <div className="space-y-3 border-b border-indigo-400/20 pb-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/35 bg-purple-500/15 px-3 py-1 text-xs font-semibold text-purple-200">
          <LibraryIcon className="h-4 w-4 text-blue-300" />
          <span>{lang === "ta" ? "தமிழ் டிஜிட்டல் நூலகம்" : "Tamil Digital Library"}</span>
        </div>
        <h1 className="font-serif text-2xl sm:text-4xl font-extrabold text-white">
          {lang === "ta"
            ? "அனைத்துத் தமிழ் நூல்கள் & காப்பகங்கள்"
            : "Complete Tamil Library & Verified Archives"}
        </h1>
        <p className="max-w-2xl text-xs sm:text-sm text-slate-300">
          {lang === "ta"
            ? "12 பிரிவுகளில் பொது உரிமம் பெற்ற செவ்வியல் நூல்கள், உள்ளூர் PDF வாசிப்பு மற்றும் அங்கீகரிக்கப்பட்ட பிரீமியம் பதிப்புகள்."
            : "Explore all 12 categories with search, verified licensing notices, pagination, and direct links to official public archives."}
        </p>
      </div>

      {/* Search + Type Filters */}
      <div className="space-y-4 rounded-2xl border border-indigo-400/20 bg-slate-900/60 p-4 backdrop-blur-xl">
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
                  ? "நூல் தலைப்பு, ஆசிரியர் அல்லது பிரிவைத் தேடுக..."
                  : "Search by book title, author, or category..."
              }
              className="w-full rounded-xl border border-indigo-400/25 bg-slate-950/80 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", labelTa: "அனைத்தும்", labelEn: "All", icon: Layers },
              { id: "pdf", labelTa: "PDF", labelEn: "PDFs", icon: FileCheck2 },
              { id: "free", labelTa: "இலவசம்", labelEn: "Free", icon: BookOpen },
              { id: "premium", labelTa: "பிரீமியம்", labelEn: "Premium", icon: Crown },
              { id: "recent", labelTa: "புதியவை", labelEn: "Recent", icon: LibraryIcon },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTypeFilter(item.id as typeof typeFilter);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    typeFilter === item.id
                      ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white"
                      : "border border-white/10 bg-slate-950/70 text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{lang === "ta" ? item.labelTa : item.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 12 Category Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              activeCategory === "all"
                ? "bg-purple-500 text-white"
                : "border border-white/10 bg-slate-950/60 text-slate-300 hover:text-white"
            }`}
          >
            {lang === "ta" ? "அனைத்துப் பிரிவுகள்" : "All Categories"}
          </button>
          {TAMIL_CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setCategory(category.id)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeCategory === category.id
                  ? "bg-gradient-to-r from-indigo-500 to-purple-500 text-white"
                  : "border border-white/10 bg-slate-950/60 text-slate-300 hover:text-white"
              }`}
            >
              {lang === "ta" ? category.tamilName : category.englishName}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-white">
            {lang === "ta"
              ? `${filteredBooks.length} நூல்கள் கிடைத்துள்ளன`
              : `${filteredBooks.length} books found`}
          </span>
          <span>
            {lang === "ta"
              ? `காட்டுவது: ${visibleBooks.length} / ${filteredBooks.length}`
              : `Showing ${visibleBooks.length} of ${filteredBooks.length}`}
          </span>
        </div>

        {visibleBooks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-indigo-400/25 bg-slate-900/50 p-10 text-center">
            <p className="font-serif text-base font-bold text-white">
              {lang === "ta" ? "பொருந்தும் நூல்கள் கிடைக்கவில்லை" : "No matching books found"}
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

        {hasMore && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-indigo-400/35 bg-slate-900/80 px-6 py-3 text-xs font-bold text-indigo-100 hover:border-purple-400"
            >
              <span>
                {lang === "ta"
                  ? `மேலும் நூல்கள் (${filteredBooks.length - visibleCount})`
                  : `Load More (${filteredBooks.length - visibleCount})`}
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Verified External Archives */}
      <section className="space-y-4 pt-6 border-t border-white/10">
        <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-white">
          <Globe className="h-5 w-5 text-blue-400" />
          <span>
            {lang === "ta"
              ? "அதிகாரப்பூர்வ பொது உரிமக் காப்பகங்கள்"
              : "Official Public-Domain Archives"}
          </span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {onlineArchives.map((arc) => (
            <div
              key={arc.domain}
              className="flex flex-col justify-between rounded-2xl border border-indigo-400/20 bg-slate-900/65 p-5 space-y-3"
            >
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] font-bold uppercase text-indigo-300">
                  {arc.domain}
                </span>
                <h3 className="font-serif text-sm font-bold text-white">{arc.title}</h3>
                <p className="text-xs leading-relaxed text-slate-400">{arc.desc}</p>
              </div>
              <a
                href={arc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/15 py-2 text-xs font-bold text-indigo-100 transition hover:bg-indigo-500/30"
              >
                <span>{lang === "ta" ? "காப்பகம் செல்க" : "Visit Archive"}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
