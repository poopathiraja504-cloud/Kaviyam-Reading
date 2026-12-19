import { lazy, Suspense, useEffect, useState } from "react";
import { getBlob, ref } from "firebase/storage";
import { AlertCircle, LoaderCircle, Lock } from "lucide-react";
import type { Book } from "../types";
import { storage } from "../config/firebase";

const PDFModalViewer = lazy(() => import("./PDFModalViewer"));

interface StoragePdfReaderProps {
  book: Book;
  onClose: () => void;
  onDownload: (book: Book, blob?: Blob) => void;
  initialPage?: number;
  progressReady?: boolean;
  onProgressChange?: (page: number, totalPages: number) => void;
  isPurchased?: boolean;
  lang?: "ta" | "en";
}

export default function StoragePdfReader({
  book,
  onClose,
  onDownload,
  initialPage = 1,
  progressReady = true,
  onProgressChange,
  isPurchased = false,
  lang = "ta",
}: StoragePdfReaderProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);

  const storagePath = book.pdfStoragePath || book.storagePath || "";
  const isPremium = Boolean(
    (book.isPaid || book.isFree === false || book.bookType === "premium") &&
      Number(book.numericPrice ?? book.price ?? 0) > 0
  );

  useEffect(() => {
    setError(null);
    setObjectUrl(null);
    setPdfBlob(null);

    if (isPremium && !isPurchased) {
      setError(
        lang === "ta"
          ? "இந்த பிரீமியம் நூலைப் படிக்க முதலில் பாதுகாப்பாகக் கொள்முதல் செய்ய வேண்டும்."
          : "This premium book is locked. Please complete verified purchase to read."
      );
      return;
    }

    if (storagePath && book.allowReadOnline === false) {
      setError(
        lang === "ta"
          ? "இந்த நூலுக்கு ஆன்லைன் வாசிப்பு அனுமதி இல்லை."
          : "Online reading is disabled for this book."
      );
      return;
    }

    if (!storagePath && !book.pdfUrl) {
      setError(
        lang === "ta"
          ? "சரிபார்க்கப்பட்ட PDF கோப்பு கிடைக்கவில்லை."
          : "No verified PDF file is available."
      );
      return;
    }

    let active = true;
    let createdUrl: string | null = null;

    if (!storagePath && book.pdfUrl) {
      setObjectUrl(book.pdfUrl);
      return () => {
        active = false;
      };
    }

    getBlob(ref(storage, storagePath))
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setPdfBlob(blob);
        setObjectUrl(createdUrl);
      })
      .catch((reason: unknown) => {
        console.error("Could not load book from Firebase Storage:", reason);
        if (active) {
          setError(
            lang === "ta"
              ? "இந்த நூலை ஏற்ற முடியவில்லை. உங்கள் கொள்முதல் அனுமதி மற்றும் இணைய இணைப்பைச் சரிபார்க்கவும்."
              : "Could not load this PDF from Firebase Storage. Verify your access permissions and connection."
          );
        }
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [book.allowReadOnline, book.pdfUrl, isPremium, isPurchased, lang, storagePath]);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#070d1f] p-6 text-center text-slate-100">
        {isPremium && !isPurchased ? (
          <Lock className="h-9 w-9 text-amber-400" />
        ) : (
          <AlertCircle className="h-9 w-9 text-rose-400" />
        )}
        <p className="max-w-md text-sm leading-relaxed text-slate-200">{error}</p>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-5 py-2.5 text-sm font-bold text-white"
        >
          {lang === "ta" ? "திரும்பு" : "Go Back"}
        </button>
      </div>
    );
  }

  if (!objectUrl) {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#070d1f] text-indigo-100"
        role="status"
      >
        <LoaderCircle className="h-8 w-8 animate-spin text-purple-400" />
        <p className="text-sm">
          {lang === "ta" ? "நூல் ஏற்றப்படுகிறது..." : "Loading book..."}
        </p>
      </div>
    );
  }

  const bookWithUrl = { ...book, pdfUrl: objectUrl };
  const allowDownload =
    !isPremium && (book.allowDownload === true || (!storagePath && Boolean(book.pdfUrl)));

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#070d1f] text-sm text-indigo-100">
          {lang === "ta" ? "PDF வாசிப்பான் ஏற்றப்படுகிறது..." : "Loading PDF Reader..."}
        </div>
      }
    >
      <PDFModalViewer
        book={bookWithUrl}
        onClose={onClose}
        onDownload={(target) => {
          if (allowDownload || (isPurchased && book.allowDownload === true)) {
            onDownload(target, pdfBlob || undefined);
          }
        }}
        allowDownload={allowDownload || (isPurchased && book.allowDownload === true)}
        initialPage={initialPage}
        progressReady={progressReady}
        onProgressChange={onProgressChange}
        lang={lang}
      />
    </Suspense>
  );
}
