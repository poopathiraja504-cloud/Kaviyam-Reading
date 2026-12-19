import React, { useMemo, useState } from "react";
import { BookOpen, ChevronRight, Search, X } from "lucide-react";
import type { Book, ReadingHistoryRecord } from "../types";
import type { Language } from "../utils/i18n";
import { TAMIL_CATEGORIES, normalizeCategoryId } from "../data/tamilCategories";
import { toEpochMs } from "../utils/firestoreDates";
import TamilBookCard from "./TamilBookCard";

interface LibraryProps {
  books: Book[];
  onSelectBook: (bookId: string) => void;
  bookmarks: string[];
  onToggleBookmark: (bookId: string) => void;
  purchasedBookIds?: Set<string>;
  readingHistory?: Record<string, ReadingHistoryRecord>;
  lang: Language;
}

const PAGE_SIZE = 12;

export default function Library({
  books,
  onSelectBook,
  bookmarks,
  onToggleBookmark,
  purchasedBookIds = new Set(),
  readingHistory = {},
  lang,
}: LibraryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedSort, setSelectedSort] = useState<"featured" | "recent" | "title">("featured");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = books.filter((b) => {
      if (q) {
        const hay = [b.title, b.tamilTitle, b.englishTitle, b.author, b.description, b.genre]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (selectedCategory !== "all") {
        const cats = new Set([
          normalizeCategoryId(b.category || b.genre),
          ...(Array.isArray(b.categoryIds) ? b.categoryIds.map(normalizeCategoryId) : []),
        ]);
        if (!cats.has(selectedCategory)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (selectedSort === "recent") {
        return (
          toEpochMs((b.createdAt ?? b.publishedAt) as never) -
          toEpochMs((a.createdAt ?? a.publishedAt) as never)
        );
      }
      if (selectedSort === "title") {
        return a.title.localeCompare(b.title);
      }
      return (b.popularity ?? 0) - (a.popularity ?? 0);
    });
  }, [books, searchQuery, selectedCategory, selectedSort]);

  const visibleBooks = filteredBooks.slice(0, visibleCount);
  const hasMore = filteredBooks.length > visibleCount;

  return (
    <div className="space-y-6 rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-[#070d1f] via-[#0e1738] to-[#17123a] p-5 sm:p-8 text-slate-100 shadow-2xl pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-indigo-400/20 pb-5">
        <div>
          <h1 className="flex items-center gap-2 font-serif text-2xl sm:text-3xl font-extrabold text-white">
            <BookOpen className="h-6 w-6 text-purple-300" />
            <span>{lang === "ta" ? "முழு நூல் பட்டியல் (Catalog)" : "Full Book Catalog"}</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            {lang === "ta"
              ? "அனைத்து இலவச மற்றும் அங்கீகரிக்கப்பட்ட பிரீமியம் தமிழ் நூல்கள்"
              : "Browse all free classical editions and verified premium Tamil books"}
          </p>
        </div>
        <span className="w-fit rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-1.5 text-xs font-bold text-indigo-200">
          {filteredBooks.length} {lang === "ta" ? "நூல்கள்" : "Books"}
        </span>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 rounded-2xl border border-indigo-400/20 bg-slate-900/60 p-4">
        <div className="sm:col-span-6 relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder={lang === "ta" ? "தேடுக..." : "Search books..."}
            className="w-full rounded-xl border border-indigo-400/25 bg-slate-950/80 py-2 pl-9 pr-8 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="sm:col-span-3">
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            className="w-full rounded-xl border border-indigo-400/25 bg-slate-950/80 px-3 py-2 text-xs sm:text-sm text-white"
          >
            <option value="all">{lang === "ta" ? "அனைத்துப் பிரிவுகள்" : "All Categories"}</option>
            {TAMIL_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === "ta" ? c.tamilName : c.englishName}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            value={selectedSort}
            onChange={(e) => setSelectedSort(e.target.value as typeof selectedSort)}
            className="w-full rounded-xl border border-indigo-400/25 bg-slate-950/80 px-3 py-2 text-xs sm:text-sm text-white"
          >
            <option value="featured">{lang === "ta" ? "பிரபலமானவை" : "Popular & Featured"}</option>
            <option value="recent">{lang === "ta" ? "சமீபத்தில் சேர்க்கப்பட்டவை" : "Recently Added"}</option>
            <option value="title">{lang === "ta" ? "தலைப்பு (A–Z)" : "Title (A–Z)"}</option>
          </select>
        </div>
      </div>

      {visibleBooks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-indigo-400/25 bg-slate-900/50 p-10 text-center text-sm text-slate-300">
          {lang === "ta" ? "பொருந்தும் நூல்கள் இல்லை." : "No books match your search criteria."}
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
                ? `மேலும் காண்க (${filteredBooks.length - visibleCount})`
                : `Load More (${filteredBooks.length - visibleCount})`}
            </span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
