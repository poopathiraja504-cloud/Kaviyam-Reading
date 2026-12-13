import { useCallback, useEffect, useMemo, useState } from "react";
import { deleteDoc, doc, serverTimestamp } from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import { BookOpen, Edit3, Plus, Search, Trash2, UploadCloud, X } from "lucide-react";
import { db, storage } from "../config/firebase";
import { getAdminBooks, getAdminChapters } from "../services/adminService";
import { publishNotification } from "../services/notificationService";
import { saveBook, updateBook } from "../services/bookService";
import { deleteManagedBookFile, uploadBookFile, uploadCover } from "../services/uploadService";
import type { FirestoreBook } from "../types/firestore";

type ManagedType = "book" | "novel";
type LicenseType = FirestoreBook["licenseType"];

interface ContentForm {
  titleTamil: string;
  titleEnglish: string;
  authorName: string;
  descriptionTamil: string;
  descriptionEnglish: string;
  category: string;
  language: "ta" | "en";
  publisher: string;
  publicationDate: string;
  tags: string;
  licenseType: LicenseType;
  licenseUrl: string;
  sourceName: string;
  sourceUrl: string;
  allowDownload: boolean;
  allowOnlineReading: boolean;
  published: boolean;
}

const EMPTY_FORM: ContentForm = {
  titleTamil: "",
  titleEnglish: "",
  authorName: "",
  descriptionTamil: "",
  descriptionEnglish: "",
  category: "",
  language: "ta",
  publisher: "",
  publicationDate: "",
  tags: "",
  licenseType: "original",
  licenseUrl: "",
  sourceName: "",
  sourceUrl: "",
  allowDownload: false,
  allowOnlineReading: true,
  published: false,
};

function toForm(book: FirestoreBook): ContentForm {
  return {
    titleTamil: book.titleTamil || "",
    titleEnglish: book.titleEnglish || "",
    authorName: book.authorName || "",
    descriptionTamil: book.descriptionTamil || "",
    descriptionEnglish: book.descriptionEnglish || "",
    category: book.categoryIds?.[0] || book.contentType,
    language: book.language || "ta",
    publisher: book.publisher || "",
    publicationDate: book.publicationDate || "",
    tags: (book.tags || []).join(", "),
    licenseType: book.licenseType || "original",
    licenseUrl: book.licenseUrl || "",
    sourceName: book.sourceName || "",
    sourceUrl: book.sourceUrl || "",
    allowDownload: book.allowDownload === true,
    allowOnlineReading: book.allowOnlineReading !== false,
    published: book.published === true,
  };
}

function displayDate(value: unknown) {
  if (!value) return "—";
  const date = value && typeof value === "object" && "toDate" in value
    ? (value as { toDate: () => Date }).toDate()
    : new Date(String(value));
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

export default function AdminContentManager({
  contentType,
  uid,
  onSaved,
  onDeleted,
}: {
  contentType: ManagedType;
  uid: string;
  onSaved?: (book: FirestoreBook) => void | Promise<void>;
  onDeleted?: (bookId: string) => void;
}) {
  const [allBooks, setAllBooks] = useState<FirestoreBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<FirestoreBook | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [form, setForm] = useState<ContentForm>(EMPTY_FORM);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [bookFile, setBookFile] = useState<File | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAllBooks(await getAdminBooks());
    } catch (reason) {
      console.error(`Could not load ${contentType} records:`, reason);
      setError("Content could not be loaded. Confirm the admin claim and Firestore rules.");
    } finally {
      setLoading(false);
    }
  }, [contentType]);

  useEffect(() => { void refresh(); }, [refresh]);

  const rows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return allBooks
      .filter((book) => book.contentType === contentType)
      .filter((book) => !term
        || (book.titleTamil || "").toLocaleLowerCase().includes(term)
        || (book.titleEnglish || "").toLocaleLowerCase().includes(term)
        || (book.authorName || "").toLocaleLowerCase().includes(term))
      .sort((left, right) => {
        const leftDate = dateValue(left.createdAt);
        const rightDate = dateValue(right.createdAt);
        return rightDate - leftDate;
      });
  }, [allBooks, contentType, search]);

  const beginCreate = () => {
    setEditing(null);
    setIsEditorOpen(true);
    setForm(EMPTY_FORM);
    setCoverFile(null);
    setBookFile(null);
    setError(null);
    setNotice(null);
  };

  const beginEdit = (book: FirestoreBook) => {
    setEditing(book);
    setIsEditorOpen(true);
    setForm(toForm(book));
    setCoverFile(null);
    setBookFile(null);
    setError(null);
    setNotice(null);
  };

  const updateForm = <K extends keyof ContentForm>(key: K, value: ContentForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!uid) {
      setError("A signed-in administrator is required.");
      return;
    }
    if (!form.titleTamil.trim() || !form.authorName.trim() || !form.descriptionTamil.trim()) {
      setError("Tamil title, author, and description are required.");
      return;
    }
    const existingFile = editing?.filePath;
    if (form.allowDownload && !bookFile && !existingFile) {
      setError("Upload a PDF or EPUB file before enabling downloads.");
      return;
    }

    setBusy(true);
    setProgress(0);
    const id = editing?.id || crypto.randomUUID();
    let newCoverPath: string | undefined;
    let newFilePath: string | undefined;
    let completionWarning: string | null = null;
    try {
      if (coverFile) {
        newCoverPath = await uploadCover(id, coverFile, (fraction) => setProgress(Math.round(fraction * (bookFile ? 45 : 85))));
      }
      if (bookFile) {
        const start = coverFile ? 50 : 0;
        newFilePath = await uploadBookFile(id, bookFile, (fraction) => setProgress(start + Math.round(fraction * (coverFile ? 45 : 85))));
      }

      const filePath = newFilePath || editing?.filePath;
      const fileType = bookFile
        ? bookFile.type === "application/epub+zip" ? "epub" as const : "pdf" as const
        : editing?.fileType;
      const copyrightStatus: FirestoreBook["copyrightStatus"] = form.licenseType === "public_domain"
        ? "public_domain"
        : form.licenseType === "cc"
          ? "cc"
          : form.licenseType === "licensed" ? "licensed" : "cleared";
      const bookData: Omit<FirestoreBook, "id" | "createdAt" | "updatedAt"> = {
        titleTamil: form.titleTamil.trim(),
        ...(form.titleEnglish.trim() ? { titleEnglish: form.titleEnglish.trim() } : {}),
        slug: editing?.slug || `${form.titleTamil.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "")}-${id.slice(0, 8)}`,
        authorId: form.authorName.trim().toLowerCase().replace(/\s+/g, "-"),
        authorName: form.authorName.trim(),
        descriptionTamil: form.descriptionTamil.trim(),
        ...(form.descriptionEnglish.trim() ? { descriptionEnglish: form.descriptionEnglish.trim() } : {}),
        contentType,
        categoryIds: form.category.trim() ? [form.category.trim()] : [contentType],
        tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 20),
        ...(form.publisher.trim() ? { publisher: form.publisher.trim() } : {}),
        ...(form.publicationDate ? { publicationDate: form.publicationDate } : {}),
        language: form.language,
        ...((newCoverPath || editing?.coverPath) ? { coverPath: newCoverPath || editing?.coverPath } : {}),
        ...(filePath ? { filePath, fileType, fileSize: bookFile?.size || editing?.fileSize } : {}),
        licenseType: form.licenseType,
        ...(form.licenseUrl.trim() ? { licenseUrl: form.licenseUrl.trim() } : {}),
        ...(form.sourceName.trim() ? { sourceName: form.sourceName.trim() } : {}),
        ...(form.sourceUrl.trim() ? { sourceUrl: form.sourceUrl.trim() } : {}),
        copyrightStatus,
        allowOnlineReading: form.allowOnlineReading,
        allowDownload: form.allowDownload,
        accessLevel: editing?.accessLevel || "public",
        featured: editing?.featured || false,
        published: form.published,
        createdBy: editing?.createdBy || uid,
      };

      if (editing) {
        await updateBook(id, {
          ...bookData,
          publishedAt: form.published
            ? (editing.published ? editing.publishedAt : serverTimestamp())
            : null,
        });
      } else {
        await saveBook(id, bookData, uid);
      }

      const saved = { ...bookData, id } as FirestoreBook;
      try {
        await onSaved?.(saved);
      } catch (callbackError) {
        console.error("Content saved but the reader list could not be refreshed:", callbackError);
        completionWarning = "Content was saved, but the library view could not be refreshed.";
      }
      setProgress(100);

      if (newCoverPath && editing?.coverPath && newCoverPath !== editing.coverPath) {
        try {
          await deleteManagedBookFile(editing.coverPath);
        } catch (cleanupError) {
          console.error("New cover saved but old cover cleanup failed:", cleanupError);
          completionWarning = "Content saved, but the old cover could not be removed from Storage.";
        }
      }
      if (newFilePath && editing?.filePath && newFilePath !== editing.filePath) {
        try {
          await deleteManagedBookFile(editing.filePath);
        } catch (cleanupError) {
          console.error("New file saved but old file cleanup failed:", cleanupError);
          completionWarning = "Content saved, but the old file could not be removed from Storage.";
        }
      }

      if (form.published && (!editing || !editing.published)) {
        try {
          await publishNotification({
            type: contentType === "novel" ? "new_novel" : "new_book",
            title: contentType === "novel" ? `New novel: ${form.titleTamil.trim()}` : `New book: ${form.titleTamil.trim()}`,
            body: form.descriptionTamil.trim().slice(0, 900),
            url: `/book/${id}`,
          });
        } catch (notificationError) {
          console.error("Content saved but notification delivery failed:", notificationError);
          completionWarning = "Content was published, but push delivery could not be confirmed.";
        }
      }

      await refresh();
      setEditing(null);
      setIsEditorOpen(false);
      setForm(EMPTY_FORM);
      setCoverFile(null);
      setBookFile(null);
      setNotice(completionWarning || (editing ? "Content updated." : "Content created."));
    } catch (reason) {
      console.error("Admin content save failed:", reason);
      if (newCoverPath && newCoverPath !== editing?.coverPath) {
        await deleteManagedBookFile(newCoverPath).catch((cleanupError) => console.error("Could not remove an unsaved cover:", cleanupError));
      }
      if (newFilePath && newFilePath !== editing?.filePath) {
        await deleteManagedBookFile(newFilePath).catch((cleanupError) => console.error("Could not remove an unsaved book file:", cleanupError));
      }
      setError(reason instanceof Error ? reason.message : "Content could not be saved.");
    } finally {
      setBusy(false);
      window.setTimeout(() => setProgress(0), 1200);
    }
  };

  const remove = async (book: FirestoreBook) => {
    if (!window.confirm(`Delete “${book.titleTamil}” and its uploaded files? This cannot be undone.`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (book.contentType === "novel") {
        const chapters = await getAdminChapters(book.id);
        if (chapters.length) {
          throw new Error("Delete this novel’s chapters before deleting the novel.");
        }
      }
      await deleteDoc(doc(db, "books", book.id));
      const cleanupFailures: string[] = [];
      for (const path of [book.coverPath, book.filePath].filter((value): value is string => Boolean(value))) {
        try {
          await deleteManagedBookFile(path);
        } catch (cleanupError) {
          console.error(`Content record deleted but Storage cleanup failed for ${path}:`, cleanupError);
          cleanupFailures.push(path);
        }
      }
      onDeleted?.(book.id);
      await refresh();
      setNotice(cleanupFailures.length
        ? "Content record deleted, but one or more uploaded files could not be removed from Storage."
        : "Content and its managed files were deleted.");
    } catch (reason) {
      console.error("Could not delete admin content:", reason);
      setError(reason instanceof Error ? reason.message : "Content could not be deleted.");
    } finally {
      setBusy(false);
    }
  };

  const title = contentType === "book" ? "Book management" : "Novel management";

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Firestore + Storage</p>
          <h1 className="mt-1 text-2xl font-bold text-white">{title}</h1>
        </div>
        <button type="button" onClick={beginCreate} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:brightness-110">
          <Plus className="h-4 w-4" /> Add {contentType}
        </button>
      </header>

      {error && <p className="rounded-xl border border-red-400/20 bg-red-950/30 p-3 text-sm text-red-200" role="alert">{error}</p>}
      {notice && <p className="rounded-xl border border-emerald-400/20 bg-emerald-950/20 p-3 text-sm text-emerald-200" role="status">{notice}</p>}

      <label className="relative block max-w-lg">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title or author" className="w-full rounded-xl border border-white/10 bg-slate-900 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-violet-400" />
      </label>

      {loading ? <p className="text-sm text-slate-400" role="status">Loading content…</p> : rows.length ? (
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((book) => (
            <article key={book.id} className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
              <div className="flex items-start gap-3">
                {book.coverPath ? <ManagedCover path={book.coverPath} title={book.titleTamil} /> : <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-800"><BookOpen className="h-5 w-5 text-slate-500" /></div>}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold text-white">{book.titleTamil}</h2>
                  {book.titleEnglish && <p className="truncate text-xs text-slate-400">{book.titleEnglish}</p>}
                  <p className="mt-1 text-xs text-slate-500">{book.authorName}</p>
                  <p className="mt-2 text-[11px] text-slate-500">Created {displayDate(book.createdAt)} · {book.published ? "Published" : "Draft"}</p>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-400">{book.descriptionTamil}</p>
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={() => beginEdit(book)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5"><Edit3 className="h-3.5 w-3.5" /> Edit</button>
                <button type="button" disabled={busy} onClick={() => void remove(book)} className="inline-flex items-center gap-1 rounded-lg border border-red-400/20 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-950/40 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      ) : <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-500">No matching {contentType} records.</p>}

      {isEditorOpen && (
        <ContentEditor
          contentType={contentType}
          editing={editing}
          form={form}
          busy={busy}
          progress={progress}
          coverFile={coverFile}
          bookFile={bookFile}
          onClose={() => {
            setEditing(null);
            setIsEditorOpen(false);
            setForm(EMPTY_FORM);
            setCoverFile(null);
            setBookFile(null);
          }}
          onSave={save}
          onFormChange={updateForm}
          onCoverChange={setCoverFile}
          onBookFileChange={setBookFile}
          error={error}
        />
      )}
    </section>
  );
}

function ContentEditor({
  contentType,
  editing,
  form,
  busy,
  progress,
  coverFile,
  bookFile,
  onClose,
  onSave,
  onFormChange,
  onCoverChange,
  onBookFileChange,
  error,
}: {
  contentType: ManagedType;
  editing: FirestoreBook | null;
  form: ContentForm;
  busy: boolean;
  progress: number;
  coverFile: File | null;
  bookFile: File | null;
  onClose: () => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => void;
  onFormChange: <K extends keyof ContentForm>(key: K, value: ContentForm[K]) => void;
  onCoverChange: (file: File | null) => void;
  onBookFileChange: (file: File | null) => void;
  error: string | null;
}) {
  const [coverUrl, setCoverUrl] = useState("");
  useEffect(() => {
    let active = true;
    if (!editing?.coverPath) {
      setCoverUrl("");
      return;
    }
    getDownloadURL(ref(storage, editing.coverPath)).then((url) => {
      if (active) setCoverUrl(url);
    }).catch((reason) => console.error("Could not preview cover file:", reason));
    return () => { active = false; };
  }, [editing]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <form onSubmit={onSave} className="max-h-[95vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 p-4 text-white shadow-2xl sm:p-6">
        <header className="flex items-start justify-between gap-3">
          <div><h2 className="text-xl font-bold">{editing ? `Edit ${contentType}` : `Add ${contentType}`}</h2><p className="mt-1 text-xs text-slate-400">Metadata is stored in Firestore; uploaded files use protected Firebase Storage paths.</p></div>
          <button type="button" onClick={onClose} aria-label="Close form" className="rounded-lg p-2 text-slate-400 hover:bg-white/5"><X className="h-4 w-4" /></button>
        </header>
        {error && <p className="rounded-xl border border-red-400/20 bg-red-950/30 p-3 text-sm text-red-200" role="alert">{error}</p>}
        {coverUrl && <img src={coverUrl} alt="Current cover" className="h-24 w-16 rounded-lg object-cover" />}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tamil title *"><input required value={form.titleTamil} onChange={(event) => onFormChange("titleTamil", event.target.value)} /></Field>
          <Field label="English title"><input value={form.titleEnglish} onChange={(event) => onFormChange("titleEnglish", event.target.value)} /></Field>
          <Field label="Author *"><input required value={form.authorName} onChange={(event) => onFormChange("authorName", event.target.value)} /></Field>
          <Field label="Category"><input value={form.category} onChange={(event) => onFormChange("category", event.target.value)} /></Field>
          <Field label="Language"><select value={form.language} onChange={(event) => onFormChange("language", event.target.value as "ta" | "en")}><option value="ta">Tamil</option><option value="en">English</option></select></Field>
          <Field label="Publisher"><input value={form.publisher} onChange={(event) => onFormChange("publisher", event.target.value)} /></Field>
          <Field label="Publication date"><input type="date" value={form.publicationDate} onChange={(event) => onFormChange("publicationDate", event.target.value)} /></Field>
          <Field label="Tags (comma separated)"><input value={form.tags} onChange={(event) => onFormChange("tags", event.target.value)} /></Field>
          <Field label="License type"><select value={form.licenseType} onChange={(event) => onFormChange("licenseType", event.target.value as LicenseType)}><option value="original">Original</option><option value="licensed">Licensed</option><option value="public_domain">Public domain</option><option value="cc">Creative Commons</option></select></Field>
          <Field label="License URL"><input type="url" value={form.licenseUrl} onChange={(event) => onFormChange("licenseUrl", event.target.value)} /></Field>
          <Field label="Source name"><input value={form.sourceName} onChange={(event) => onFormChange("sourceName", event.target.value)} /></Field>
          <Field label="Source URL"><input type="url" value={form.sourceUrl} onChange={(event) => onFormChange("sourceUrl", event.target.value)} /></Field>
          <Field label="Description (Tamil) *" wide><textarea required rows={3} value={form.descriptionTamil} onChange={(event) => onFormChange("descriptionTamil", event.target.value)} /></Field>
          <Field label="Description (English)" wide><textarea rows={3} value={form.descriptionEnglish} onChange={(event) => onFormChange("descriptionEnglish", event.target.value)} /></Field>
          <Field label="Cover image (JPEG, PNG, WebP; max 5 MB)" wide><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => onCoverChange(event.target.files?.[0] || null)} /></Field>
          <Field label="Book file (PDF or EPUB; max 100 MB)" wide><input type="file" accept=".pdf,application/pdf,.epub,application/epub+zip" onChange={(event) => onBookFileChange(event.target.files?.[0] || null)} /></Field>
        </div>
        {(coverFile || bookFile) && <p className="text-xs text-slate-400">Selected: {[coverFile?.name, bookFile?.name].filter(Boolean).join(" · ")}</p>}
        <div className="flex flex-wrap gap-4 text-xs text-slate-300">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.allowOnlineReading} onChange={(event) => onFormChange("allowOnlineReading", event.target.checked)} /> Allow online reading</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.allowDownload} onChange={(event) => onFormChange("allowDownload", event.target.checked)} /> Allow downloads</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.published} onChange={(event) => onFormChange("published", event.target.checked)} /> Published</label>
        </div>
        {busy && <div className="space-y-1" role="status" aria-live="polite"><div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full bg-violet-500 transition-all" style={{ width: `${progress}%` }} /></div><p className="text-xs text-slate-400">Saving and uploading: {progress}%</p></div>}
        <footer className="flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><UploadCloud className="h-4 w-4" />{busy ? "Saving…" : "Save"}</button>
        </footer>
      </form>
    </div>
  );
}

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`space-y-1 text-xs font-semibold text-slate-300 ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      <div className="[&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-white/10 [&_input]:bg-slate-900 [&_input]:px-3 [&_input]:py-2 [&_input]:text-sm [&_input]:text-white [&_input]:outline-none [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-white/10 [&_select]:bg-slate-900 [&_select]:px-3 [&_select]:py-2 [&_select]:text-sm [&_select]:text-white [&_textarea]:w-full [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:border-white/10 [&_textarea]:bg-slate-900 [&_textarea]:px-3 [&_textarea]:py-2 [&_textarea]:text-sm [&_textarea]:text-white [&_input[type=file]]:text-xs">
        {children}
      </div>
    </label>
  );
}

function dateValue(value: unknown) {
  if (!value) return 0;
  const date = value && typeof value === "object" && "toDate" in value
    ? (value as { toDate: () => Date }).toDate()
    : new Date(String(value));
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function ManagedCover({ path, title }: { path: string; title: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    getDownloadURL(ref(storage, path)).then((downloadUrl) => {
      if (active) setUrl(downloadUrl);
    }).catch((reason) => console.error("Could not load book cover:", reason));
    return () => { active = false; };
  }, [path]);
  return url ? <img src={url} alt={`${title} cover`} className="h-16 w-12 shrink-0 rounded-lg object-cover" /> : <div className="h-16 w-12 shrink-0 animate-pulse rounded-lg bg-slate-800" aria-label="Loading cover" />;
}
