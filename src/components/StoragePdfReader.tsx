import { lazy, Suspense, useEffect, useState } from "react";
import { getBlob, ref } from "firebase/storage";
import { AlertCircle, LoaderCircle } from "lucide-react";
import type { Book } from "../types";
import { storage } from "../config/firebase";
const PDFModalViewer = lazy(() => import("./PDFModalViewer"));

interface StoragePdfReaderProps {
  book: Book;
  onClose: () => void;
  onDownload: (book: Book, blob?: Blob) => void;
}

export default function StoragePdfReader({ book, onClose, onDownload }: StoragePdfReaderProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (book.storagePath && !book.allowReadOnline) {
      setError("இந்த நூலுக்கு ஆன்லைன் வாசிப்பு அனுமதி இல்லை.");
      return;
    }
    if (!book.storagePath && !book.pdfUrl) {
      setError("வாசிப்பு கோப்பு கிடைக்கவில்லை.");
      return;
    }

    let active = true;
    let createdUrl: string | null = null;
    if (book.pdfUrl && !book.storagePath) {
      setObjectUrl(book.pdfUrl);
      return () => setObjectUrl(null);
    }

    getBlob(ref(storage, book.storagePath))
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setPdfBlob(blob);
        setObjectUrl(createdUrl);
      })
      .catch((reason: unknown) => {
        console.error("Could not load book from Firebase Storage:", reason);
        if (active) setError("இந்த நூலை இப்போது ஏற்ற முடியவில்லை. அனுமதி மற்றும் இணைய இணைப்பைச் சரிபார்க்கவும்.");
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [book.allowReadOnline, book.pdfUrl, book.storagePath]);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F7F1E3] p-6 text-center">
        <AlertCircle className="h-8 w-8 text-[#7A1F2B]" />
        <p className="max-w-md text-sm text-stone-700">{error}</p>
        <button type="button" onClick={onClose} className="rounded-xl bg-[#7A1F2B] px-5 py-3 text-sm font-bold text-white">திரும்பு</button>
      </div>
    );
  }

  if (!objectUrl) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F7F1E3] text-stone-700" role="status">
        <LoaderCircle className="h-7 w-7 animate-spin text-[#7A1F2B]" />
        <p className="text-sm">நூல் ஏற்றப்படுகிறது...</p>
      </div>
    );
  }

  const bookWithUrl = { ...book, pdfUrl: objectUrl };
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#F7F1E3] text-sm text-stone-700">PDF வாசிப்பான் ஏற்றப்படுகிறது...</div>}>
      <PDFModalViewer
        book={bookWithUrl}
        onClose={onClose}
        onDownload={(target) => { if (book.allowDownload === true || (!book.storagePath && book.pdfUrl)) onDownload(target, pdfBlob || undefined); }}
        allowDownload={book.allowDownload === true || (!book.storagePath && Boolean(book.pdfUrl))}
      />
    </Suspense>
  );
}
