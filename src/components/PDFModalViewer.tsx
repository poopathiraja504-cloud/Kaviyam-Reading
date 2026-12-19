import React, { useState, useEffect, useRef, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist";
import type { Book } from "../types";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  X,
  RotateCw,
  FileText,
  Layers,
  BookOpen,
  Volume2,
  VolumeX,
  RefreshCw,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";

// Configure local worker to avoid network/CORS failures
if (typeof window !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

interface PDFModalViewerProps {
  book: Book;
  onClose: () => void;
  onDownload: (book: Book) => void;
  isDark?: boolean;
  allowDownload?: boolean;
  initialPage?: number;
  progressReady?: boolean;
  onProgressChange?: (page: number, totalPages: number) => void;
  lang?: "ta" | "en";
}

export const PDFModalViewer: React.FC<PDFModalViewerProps> = ({
  book,
  onClose,
  onDownload,
  allowDownload = true,
  initialPage = 1,
  progressReady = true,
  onProgressChange,
  lang = "ta",
}) => {
  const hasChapters = Array.isArray(book.chapters) && book.chapters.length > 0;
  const [numPages, setNumPages] = useState<number>(book.pageCount || 1);
  const [currentPage, setCurrentPage] = useState<number>(Math.max(1, initialPage));
  const [pageInput, setPageInput] = useState<string>(String(Math.max(1, initialPage)));
  const [scale, setScale] = useState<number>(1.15);
  const [rotation, setRotation] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showThumbnails, setShowThumbnails] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"canvas" | "article">("canvas");
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<any>(null);
  const loadingTaskRef = useRef<any>(null);
  const renderTaskRef = useRef<any>(null);
  const touchStartXRef = useRef<number | null>(null);
  const fittedOnceRef = useRef<boolean>(false);
  const lastReportedRef = useRef<string>("");
  const initialPageRef = useRef<number>(Math.max(1, Math.floor(initialPage) || 1));
  const userNavigatedRef = useRef<boolean>(false);
  const appliedInitialRestoreRef = useRef<boolean>(false);
  const langRef = useRef<"ta" | "en">(lang);
  langRef.current = lang;
  const loadedUrlRef = useRef<string | null>(null);

  // Keep latest initialPage in a ref before document finishes loading so page turns never trigger reload.
  useEffect(() => {
    const normalized = Math.max(1, Math.floor(initialPage) || 1);
    initialPageRef.current = normalized;

    // If saved reading history arrives asynchronously after the PDF opened (e.g. direct /reader/ refresh)
    // and the user has not manually flipped pages yet, jump cleanly without reloading the PDF.
    if (
      !isLoading &&
      !loadError &&
      progressReady &&
      !userNavigatedRef.current &&
      !appliedInitialRestoreRef.current &&
      pdfDocRef.current
    ) {
      appliedInitialRestoreRef.current = true;
      const clamped = Math.min(normalized, Math.max(1, numPages));
      if (clamped !== currentPage) {
        setCurrentPage(clamped);
        setPageInput(String(clamped));
      }
    }
  }, [initialPage, isLoading, loadError, progressReady, numPages, currentPage]);

  const clampPage = useCallback(
    (page: number) => Math.min(Math.max(1, Math.floor(page) || 1), Math.max(1, numPages)),
    [numPages]
  );

  // Load PDF Document ONLY when book.pdfUrl changes (or user explicitly retries)
  const loadPdf = useCallback(async () => {
    const activeLang = langRef.current;
    if (!book.pdfUrl) {
      setLoadError(
        activeLang === "ta"
          ? "இந்த நூலுக்கான சரிபார்க்கப்பட்ட PDF கோப்பு கிடைக்கவில்லை."
          : "No verified PDF file is available for this book."
      );
      setIsLoading(false);
      if (hasChapters) setViewMode("article");
      return;
    }

    try {
      setIsLoading(true);
      setLoadError(null);
      fittedOnceRef.current = false;
      userNavigatedRef.current = false;
      appliedInitialRestoreRef.current = false;
      lastReportedRef.current = "";
      loadedUrlRef.current = book.pdfUrl;

      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      if (loadingTaskRef.current && typeof loadingTaskRef.current.destroy === "function") {
        void loadingTaskRef.current.destroy().catch(() => {});
        loadingTaskRef.current = null;
      }
      pdfDocRef.current = null;

      const loadingTask = pdfjsLib.getDocument({
        url: book.pdfUrl,
        cMapUrl: `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/cmaps/`,
        cMapPacked: true,
      });
      loadingTaskRef.current = loadingTask;

      const pdf = await loadingTask.promise;
      if (loadingTaskRef.current !== loadingTask) {
        void loadingTask.destroy?.().catch(() => {});
        return;
      }

      pdfDocRef.current = pdf;
      const total = pdf.numPages || 1;
      setNumPages(total);

      const startPage = Math.min(Math.max(1, initialPageRef.current || 1), total);
      setCurrentPage(startPage);
      setPageInput(String(startPage));
      setViewMode("canvas");
      setIsLoading(false);
    } catch (err: any) {
      if (err?.name === "AbortException" || loadedUrlRef.current !== book.pdfUrl) return;
      console.error("PDF.js loading failed:", err);
      const currentLang = langRef.current;
      setLoadError(
        currentLang === "ta"
          ? "PDF கோப்பை ஏற்ற முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்."
          : "Could not load the PDF document. Check your connection and try again."
      );
      setIsLoading(false);
    }
  }, [book.pdfUrl, hasChapters]);

  useEffect(() => {
    void loadPdf();
    return () => {
      loadedUrlRef.current = null;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (loadingTaskRef.current && typeof loadingTaskRef.current.destroy === "function") {
        void loadingTaskRef.current.destroy().catch(() => {});
        loadingTaskRef.current = null;
      }
      pdfDocRef.current = null;
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [loadPdf]);

  // Keep page input box synced
  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  // Persist reading progress whenever page/numPages is resolved and user progress hydration finished
  useEffect(() => {
    if (isLoading || loadError || !progressReady || !onProgressChange || numPages < 1) return;
    if (!appliedInitialRestoreRef.current && !userNavigatedRef.current) return;
    const key = `${book.id}_${currentPage}_${numPages}`;
    if (lastReportedRef.current === key) return;
    lastReportedRef.current = key;
    onProgressChange(currentPage, numPages);
  }, [book.id, currentPage, numPages, isLoading, loadError, progressReady, onProgressChange]);

  // Sync fullscreen icon with browser state (handles Esc key)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || (document as any).webkitFullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange as EventListener);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange as EventListener);
    };
  }, []);

  // Fit-to-width helper
  const computeFitScale = useCallback(async () => {
    if (!pdfDocRef.current || !mainRef.current) return null;
    try {
      const page = await pdfDocRef.current.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1, rotation });
      const availableWidth = Math.max(260, mainRef.current.clientWidth - 28);
      return Number(Math.min(Math.max(availableWidth / baseViewport.width, 0.5), 1.8).toFixed(2));
    } catch {
      return null;
    }
  }, [currentPage, rotation]);

  // Render Page to Canvas
  const renderPage = useCallback(
    async (pageNum: number) => {
      if (!pdfDocRef.current || !canvasRef.current || viewMode !== "canvas") return;

      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
        }

        const page = await pdfDocRef.current.getPage(pageNum);

        // Auto-fit once on initial open for great mobile/tablet reading
        let activeScale = scale;
        if (!fittedOnceRef.current && mainRef.current) {
          fittedOnceRef.current = true;
          const baseViewport = page.getViewport({ scale: 1, rotation });
          const availableWidth = Math.max(260, mainRef.current.clientWidth - 28);
          const fit = Math.min(Math.max(availableWidth / baseViewport.width, 0.55), 1.35);
          if (Math.abs(fit - scale) > 0.08 && availableWidth < 900) {
            activeScale = Number(fit.toFixed(2));
            setScale(activeScale);
            return;
          }
        }

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;

        const viewport = page.getViewport({ scale: activeScale, rotation });
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(viewport.width * pixelRatio);
        canvas.height = Math.floor(viewport.height * pixelRatio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        const renderTask = page.render({
          canvasContext: ctx,
          viewport,
        });
        renderTaskRef.current = renderTask;
        await renderTask.promise;
      } catch (err: any) {
        if (err?.name !== "RenderingCancelledException") {
          console.error("Canvas render error:", err);
        }
      }
    },
    [scale, rotation, viewMode]
  );

  useEffect(() => {
    if (!isLoading && !loadError && pdfDocRef.current && viewMode === "canvas") {
      void renderPage(currentPage);
    }
  }, [currentPage, scale, rotation, isLoading, loadError, viewMode, renderPage]);

  const goToPage = useCallback(
    (targetPage: number) => {
      userNavigatedRef.current = true;
      setCurrentPage(clampPage(targetPage));
    },
    [clampPage]
  );

  const handlePrevPage = useCallback(() => {
    userNavigatedRef.current = true;
    setCurrentPage((prev) => Math.max(1, prev - 1));
  }, []);

  const handleNextPage = useCallback(() => {
    userNavigatedRef.current = true;
    setCurrentPage((prev) => Math.min(numPages, prev + 1));
  }, [numPages]);

  const handleZoomIn = () => setScale((prev) => Math.min(Number((prev + 0.2).toFixed(2)), 3.0));
  const handleZoomOut = () => setScale((prev) => Math.max(Number((prev - 0.2).toFixed(2)), 0.5));
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);

  const handleFitWidth = async () => {
    const fit = await computeFitScale();
    if (fit) setScale(fit);
    else setScale(1.1);
  };

  const handlePageJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) {
      goToPage(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const handleToggleFullscreen = () => {
    const el = containerRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    if (!el) return;
    const activeFs = document.fullscreenElement || (document as any).webkitFullscreenElement;
    if (!activeFs) {
      if (el.requestFullscreen) {
        el.requestFullscreen().catch((err) => console.warn("Fullscreen request error:", err));
      } else if (el.webkitRequestFullscreen) {
        try {
          void el.webkitRequestFullscreen();
        } catch (err) {
          console.warn("WebKit fullscreen request error:", err);
        }
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch((err) => console.warn("Exit fullscreen error:", err));
    } else if ((document as any).webkitExitFullscreen) {
      try {
        void (document as any).webkitExitFullscreen();
      } catch (err) {
        console.warn("WebKit exit fullscreen error:", err);
      }
    }
  };

  // Mobile swipe navigation
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 65) {
      if (delta < 0) handleNextPage();
      else handlePrevPage();
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if (e.key === "Escape") {
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        } else {
          onClose();
        }
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        handlePrevPage();
      } else if (e.key === "ArrowRight" || e.key === "PageDown") {
        handleNextPage();
      } else if (e.key === "+" || e.key === "=") {
        handleZoomIn();
      } else if (e.key === "-") {
        handleZoomOut();
      } else if (e.key === "0") {
        void handleFitWidth();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleNextPage, handlePrevPage, onClose]);

  const toggleSpeech = () => {
    if (!("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      const chapter = book.chapters[currentPage - 1] || book.chapters[0];
      const textToRead = chapter
        ? `${chapter.chapterTitle || ""}. ${chapter.content}`
        : `${book.title}. ${book.description}`;
      const utterance = new SpeechSynthesisUtterance(textToRead);
      utterance.lang = "ta-IN";
      utterance.rate = 0.95;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
    }
  };

  const progressPercent = numPages > 0 ? Math.min(100, Math.round((currentPage / numPages) * 100)) : 0;
  const currentChapter = book.chapters[currentPage - 1];

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${book.title} PDF Viewer`}
      className="fixed inset-0 z-50 flex flex-col bg-[#060b18]/98 text-slate-100 backdrop-blur-2xl"
    >
      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-400/20 bg-gradient-to-r from-[#091127] via-[#11193a] to-[#1a133d] px-3 sm:px-5 py-2.5 shadow-xl">
        {/* Left: Back & Book Title */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-indigo-100 transition hover:border-purple-400 hover:bg-slate-800"
            aria-label="Close PDF Viewer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === "ta" ? "திரும்பு" : "Back"}</span>
          </button>

          <div className="min-w-0">
            <h2 className="truncate font-serif text-xs sm:text-sm font-bold text-white" title={book.title}>
              {book.tamilTitle || book.title}
            </h2>
            <p className="hidden md:block truncate text-[10px] text-indigo-300">
              {book.author} · {progressPercent}% {lang === "ta" ? "வாசிக்கப்பட்டது" : "read"}
            </p>
          </div>
        </div>

        {/* Center: Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {hasChapters && (
            <div className="flex items-center rounded-xl border border-white/15 bg-slate-900/80 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("canvas")}
                className={`flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${
                  viewMode === "canvas" ? "bg-indigo-600 text-white" : "text-slate-300"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("article")}
                className={`flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${
                  viewMode === "article" ? "bg-indigo-600 text-white" : "text-slate-300"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{lang === "ta" ? "உரை" : "Text"}</span>
              </button>
            </div>
          )}

          {/* Page Navigation + Direct Input */}
          <form
            onSubmit={handlePageJumpSubmit}
            className="flex items-center gap-1 rounded-xl border border-indigo-400/25 bg-slate-900/80 px-1.5 py-1 text-xs"
          >
            <button
              type="button"
              onClick={handlePrevPage}
              disabled={currentPage <= 1}
              className="cursor-pointer rounded-lg p-1 text-slate-200 hover:bg-indigo-500/20 disabled:opacity-30"
              aria-label="Previous Page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="text"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ""))}
              onBlur={() => {
                const parsed = parseInt(pageInput, 10);
                if (!Number.isNaN(parsed) && clampPage(parsed) !== currentPage) {
                  goToPage(parsed);
                } else {
                  setPageInput(String(currentPage));
                }
              }}
              aria-label="Current page number"
              className="w-10 rounded-md border border-white/15 bg-slate-950 px-1 py-0.5 text-center text-xs font-bold text-indigo-200 focus:border-purple-400 focus:outline-none"
            />
            <span className="text-slate-500">/</span>
            <span className="min-w-[18px] text-slate-300">{numPages}</span>
            <button
              type="button"
              onClick={handleNextPage}
              disabled={currentPage >= numPages}
              className="cursor-pointer rounded-lg p-1 text-slate-200 hover:bg-indigo-500/20 disabled:opacity-30"
              aria-label="Next Page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </form>

          {/* Zoom Controls */}
          {viewMode === "canvas" && (
            <div className="flex items-center gap-0.5 rounded-xl border border-indigo-400/25 bg-slate-900/80 px-1 py-1">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={scale <= 0.5}
                className="cursor-pointer rounded-lg p-1 text-slate-200 hover:bg-indigo-500/20 disabled:opacity-30"
                aria-label="Zoom Out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleFitWidth()}
                className="cursor-pointer px-1.5 text-[11px] font-bold text-indigo-200 hover:text-white"
                title={lang === "ta" ? "திரை அகலத்திற்கு பொருத்து" : "Fit width"}
              >
                {Math.round(scale * 100)}%
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={scale >= 3.0}
                className="cursor-pointer rounded-lg p-1 text-slate-200 hover:bg-indigo-500/20 disabled:opacity-30"
                aria-label="Zoom In"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRotate}
                className="hidden sm:inline-flex cursor-pointer rounded-lg p-1 text-slate-200 hover:bg-indigo-500/20"
                aria-label="Rotate Page"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Page List Toggle */}
          <button
            type="button"
            onClick={() => setShowThumbnails((prev) => !prev)}
            className={`hidden sm:inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-semibold ${
              showThumbnails
                ? "border-purple-400 bg-purple-500/25 text-purple-200"
                : "border-white/15 bg-slate-900/80 text-slate-300 hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{lang === "ta" ? "பக்கங்கள்" : "Pages"}</span>
          </button>

          {viewMode === "article" && (
            <button
              type="button"
              onClick={toggleSpeech}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-slate-900/80 px-2 py-1.5 text-xs font-semibold text-slate-200"
            >
              {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {/* Right: Download / Fullscreen / Close */}
        <div className="flex items-center gap-1.5">
          {allowDownload && (
            <button
              type="button"
              onClick={() => onDownload(book)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-3 py-1.5 text-xs font-bold text-white shadow-md hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{lang === "ta" ? "பதிவிறக்கு" : "Download"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="cursor-pointer rounded-xl border border-white/15 bg-slate-900/80 p-1.5 text-slate-200 hover:border-purple-400"
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-white/15 bg-slate-900/80 p-1.5 text-slate-300 hover:bg-rose-600 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Thin Reading Progress Bar */}
      <div className="h-1 w-full bg-slate-900">
        <div
          className="h-full bg-gradient-to-r from-blue-500 via-indigo-400 to-purple-500 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Main Content */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Page Index Sidebar */}
        {showThumbnails && (
          <aside className="w-44 sm:w-52 shrink-0 overflow-y-auto border-r border-indigo-400/20 bg-slate-950/90 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-300">
                {lang === "ta" ? `பக்கங்கள் (${numPages})` : `Pages (${numPages})`}
              </span>
              <button
                type="button"
                onClick={() => setShowThumbnails(false)}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((pNum) => (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => goToPage(pNum)}
                  className={`cursor-pointer rounded-xl border p-2 text-center text-xs font-bold transition ${
                    currentPage === pNum
                      ? "border-purple-400 bg-purple-500/25 text-white"
                      : "border-white/10 bg-slate-900/70 text-slate-400 hover:border-indigo-400/50 hover:text-white"
                  }`}
                >
                  {pNum}
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* Reader Viewport */}
        <main
          ref={mainRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="flex flex-1 flex-col items-center overflow-auto bg-[#060b18] p-3 sm:p-6"
        >
          {isLoading ? (
            <div className="my-auto flex flex-col items-center gap-3 text-center" role="status">
              <RefreshCw className="h-9 w-9 animate-spin text-indigo-400" />
              <p className="text-sm font-medium text-indigo-100">
                {lang === "ta"
                  ? "PDF ஆவணம் ஏற்றப்படுகிறது..."
                  : "Loading PDF document..."}
              </p>
            </div>
          ) : loadError && viewMode === "canvas" ? (
            <div className="my-auto max-w-md space-y-4 rounded-2xl border border-rose-400/30 bg-slate-900/90 p-6 text-center shadow-xl">
              <AlertTriangle className="mx-auto h-9 w-9 text-rose-400" />
              <h3 className="font-serif text-base font-bold text-white">
                {lang === "ta" ? "PDF திறக்க முடியவில்லை" : "Unable to Load PDF"}
              </h3>
              <p className="text-xs leading-relaxed text-slate-300">{loadError}</p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void loadPdf()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{lang === "ta" ? "மீண்டும் முயற்சி" : "Retry"}</span>
                </button>
                {allowDownload && book.pdfUrl && (
                  <button
                    type="button"
                    onClick={() => onDownload(book)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{lang === "ta" ? "பதிவிறக்கு" : "Download PDF"}</span>
                  </button>
                )}
              </div>
            </div>
          ) : viewMode === "canvas" ? (
            <div className="flex flex-col items-center gap-4 pb-8">
              <div className="overflow-hidden rounded-lg bg-white shadow-2xl shadow-black/80 ring-1 ring-indigo-300/20">
                <canvas ref={canvasRef} className="block" />
              </div>

              {/* Bottom Floating Page Bar */}
              <div className="sticky bottom-3 flex items-center gap-3 rounded-full border border-indigo-400/30 bg-slate-900/95 px-4 py-1.5 shadow-2xl backdrop-blur-xl">
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={currentPage <= 1}
                  className="cursor-pointer rounded-full p-1 text-slate-200 hover:bg-indigo-500/25 disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-semibold text-indigo-100">
                  {lang === "ta" ? "பக்கம் " : "Page "}
                  <strong className="text-white">{currentPage}</strong> / {numPages}
                </span>
                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={currentPage >= numPages}
                  className="cursor-pointer rounded-full p-1 text-slate-200 hover:bg-indigo-500/25 disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <p className="sm:hidden text-[10px] text-slate-500">
                {lang === "ta" ? "பக்கம் மாற்ற இடது / வலது ஸ்வைப் செய்க" : "Swipe left or right to turn pages"}
              </p>
            </div>
          ) : (
            <div className="w-full max-w-3xl rounded-2xl border border-indigo-400/20 bg-slate-900/95 p-6 sm:p-10 shadow-2xl">
              <div className="mb-5 border-b border-white/10 pb-4">
                <p className="text-xs font-bold text-indigo-300">
                  {lang === "ta" ? `அத்தியாயம் ${currentPage} / ${numPages}` : `Chapter ${currentPage} / ${numPages}`}
                </p>
                <h3 className="mt-1 font-serif text-xl sm:text-2xl font-bold text-white">
                  {currentChapter?.chapterTitle || book.title}
                </h3>
              </div>
              <div className="space-y-4 text-sm sm:text-base leading-loose text-slate-200">
                {currentChapter
                  ? currentChapter.content.split("\n\n").map((para, i) => (
                      <p key={i} className="whitespace-pre-line">
                        {para}
                      </p>
                    ))
                  : book.description}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default PDFModalViewer;
