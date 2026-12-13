import { useCallback, useEffect, useMemo, useState } from "react";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Eye, FilePlus2, Pencil, Search, Trash2, X } from "lucide-react";
import { db } from "../config/firebase";
import {
  deleteAdminChapter,
  getAdminBooks,
  getAdminChapters,
  saveAdminChapter,
  type AdminChapter,
} from "../services/adminService";
import type { FirestoreBook } from "../types/firestore";

interface ChapterForm {
  chapterNumber: string;
  titleTamil: string;
  titleEnglish: string;
  content: string;
  published: boolean;
}

const EMPTY_FORM: ChapterForm = {
  chapterNumber: "",
  titleTamil: "",
  titleEnglish: "",
  content: "",
  published: false,
};

export default function AdminChapterManager({ uid }: { uid: string }) {
  const [novels, setNovels] = useState<FirestoreBook[]>([]);
  const [novelId, setNovelId] = useState("");
  const [chapters, setChapters] = useState<AdminChapter[]>([]);
  const [editing, setEditing] = useState<AdminChapter | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [preview, setPreview] = useState<AdminChapter | null>(null);
  const [form, setForm] = useState<ChapterForm>(EMPTY_FORM);
  const [search, setSearch] = useState("");
  const [loadingNovels, setLoadingNovels] = useState(true);
  const [loadingChapters, setLoadingChapters] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadNovels = useCallback(async () => {
    setLoadingNovels(true);
    try {
      const allBooks = await getAdminBooks();
      const novelRecords = allBooks.filter((book) => book.contentType === "novel");
      setNovels(novelRecords);
      setNovelId((current) => current && novelRecords.some((book) => book.id === current)
        ? current
        : novelRecords[0]?.id || "");
    } catch (reason) {
      console.error("Could not load novels for chapter management:", reason);
      setError("Novels could not be loaded. Confirm administrator access.");
    } finally {
      setLoadingNovels(false);
    }
  }, []);

  const loadChapters = useCallback(async () => {
    if (!novelId) {
      setChapters([]);
      return;
    }
    setLoadingChapters(true);
    setError(null);
    try {
      setChapters(await getAdminChapters(novelId));
    } catch (reason) {
      console.error(`Could not load chapters for ${novelId}:`, reason);
      setError("Chapters could not be loaded. Check Firestore rules and required indexes.");
    } finally {
      setLoadingChapters(false);
    }
  }, [novelId]);

  useEffect(() => { void loadNovels(); }, [loadNovels]);
  useEffect(() => { void loadChapters(); }, [loadChapters]);

  const rows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return chapters.filter((chapter) =>
      !term
      || chapter.titleTamil.toLocaleLowerCase().includes(term)
      || (chapter.titleEnglish || "").toLocaleLowerCase().includes(term)
      || String(chapter.chapterNumber).includes(term),
    );
  }, [chapters, search]);

  const beginCreate = () => {
    setEditing(null);
    setIsEditorOpen(true);
    setForm({ ...EMPTY_FORM, chapterNumber: String((chapters.at(-1)?.chapterNumber || 0) + 1) });
    setError(null);
    setMessage(null);
  };

  const beginEdit = (chapter: AdminChapter) => {
    setEditing(chapter);
    setIsEditorOpen(true);
    setForm({
      chapterNumber: String(chapter.chapterNumber),
      titleTamil: chapter.titleTamil,
      titleEnglish: chapter.titleEnglish || "",
      content: chapter.content,
      published: chapter.published,
    });
    setError(null);
    setMessage(null);
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!novelId) {
      setError("Select a novel before adding chapters.");
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await saveAdminChapter({
        novelId,
        chapterNumber: Number(form.chapterNumber),
        titleTamil: form.titleTamil,
        titleEnglish: form.titleEnglish,
        content: form.content,
        published: form.published,
      }, uid, editing || undefined);
      setEditing(null);
      setIsEditorOpen(false);
      setForm(EMPTY_FORM);
      setMessage(form.published ? "Chapter published." : "Chapter draft saved.");
      await loadChapters();
    } catch (reason) {
      console.error("Could not save novel chapter:", reason);
      setError(reason instanceof Error ? reason.message : "Chapter could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (chapter: AdminChapter) => {
    setSaving(true);
    setError(null);
    try {
      await updateDoc(doc(db, "chapters", chapter.id), {
        published: !chapter.published,
        updatedAt: serverTimestamp(),
      });
      await loadChapters();
      setMessage(chapter.published ? "Chapter is now a draft." : "Chapter published.");
    } catch (reason) {
      console.error("Could not change chapter publication:", reason);
      setError("Chapter publication could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (chapter: AdminChapter) => {
    if (!window.confirm(`Delete chapter ${chapter.chapterNumber}: ${chapter.titleTamil}?`)) return;
    setSaving(true);
    setError(null);
    try {
      await deleteAdminChapter(chapter.id);
      setChapters((current) => current.filter((entry) => entry.id !== chapter.id));
      setMessage("Chapter deleted.");
    } catch (reason) {
      console.error("Could not delete chapter:", reason);
      setError("Chapter could not be deleted.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Novel chapters</p><h1 className="mt-1 text-2xl font-bold text-white">Chapter management</h1></div>
        <button type="button" disabled={!novelId} onClick={beginCreate} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"><FilePlus2 className="h-4 w-4" /> Add chapter</button>
      </header>

      {error && <p className="rounded-xl border border-red-400/20 bg-red-950/30 p-3 text-sm text-red-200" role="alert">{error}</p>}
      {message && <p className="rounded-xl border border-emerald-400/20 bg-emerald-950/20 p-3 text-sm text-emerald-200" role="status">{message}</p>}

      <div className="grid gap-3 sm:grid-cols-[minmax(0,20rem)_1fr]">
        <label className="space-y-1 text-xs font-semibold text-slate-400">Parent novel
          <select value={novelId} disabled={loadingNovels} onChange={(event) => { setNovelId(event.target.value); setEditing(null); }} className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white">
            <option value="">Select a novel</option>
            {novels.map((novel) => <option key={novel.id} value={novel.id}>{novel.titleTamil} {!novel.published ? "(draft)" : ""}</option>)}
          </select>
        </label>
        <label className="relative self-end">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title or chapter number" className="w-full rounded-xl border border-white/10 bg-slate-900 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-violet-400" />
        </label>
      </div>

      {loadingChapters ? <p role="status" className="text-sm text-slate-400">Loading chapters…</p> : rows.length ? (
        <div className="space-y-2">
          {rows.map((chapter) => (
            <article key={chapter.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/80 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white"><span className="mr-2 text-violet-300">{chapter.chapterNumber}.</span>{chapter.titleTamil}</p>
                {chapter.titleEnglish && <p className="mt-1 text-xs text-slate-500">{chapter.titleEnglish}</p>}
                <p className="mt-1 line-clamp-2 text-xs text-slate-400">{chapter.content}</p>
                <span className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${chapter.published ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-200"}`}>{chapter.published ? "Published" : "Draft"}</span>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => setPreview(chapter)} title="Preview chapter" className="rounded-lg p-2 text-slate-300 hover:bg-white/5"><Eye className="h-4 w-4" /></button>
                <button type="button" onClick={() => beginEdit(chapter)} title="Edit chapter" className="rounded-lg p-2 text-slate-300 hover:bg-white/5"><Pencil className="h-4 w-4" /></button>
                <button type="button" disabled={saving} onClick={() => void togglePublished(chapter)} className="rounded-lg border border-white/10 px-2 py-1 text-[10px] font-semibold text-slate-200 disabled:opacity-50">{chapter.published ? "Unpublish" : "Publish"}</button>
                <button type="button" disabled={saving} onClick={() => void remove(chapter)} title="Delete chapter" className="rounded-lg p-2 text-red-300 hover:bg-red-950/40"><Trash2 className="h-4 w-4" /></button>
              </div>
            </article>
          ))}
        </div>
      ) : <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-500">{novelId ? "No chapters for this novel yet." : "Select or create a novel first."}</p>}

      {isEditorOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 sm:p-6">
          <form onSubmit={save} className="max-h-[95vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 p-5 text-white">
            <header className="flex items-start justify-between"><div><h2 className="text-xl font-bold">{editing ? "Edit chapter" : "Add chapter"}</h2><p className="mt-1 text-xs text-slate-400">{novels.find((novel) => novel.id === novelId)?.titleTamil}</p></div><button type="button" onClick={() => { setEditing(null); setIsEditorOpen(false); }} aria-label="Close chapter form" className="rounded-lg p-2 text-slate-400 hover:bg-white/5"><X className="h-4 w-4" /></button></header>
            <label className="block space-y-1 text-xs text-slate-300">Chapter number<input type="number" min={1} step={1} required value={form.chapterNumber} onChange={(event) => setForm((current) => ({ ...current, chapterNumber: event.target.value }))} className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white" /></label>
            <label className="block space-y-1 text-xs text-slate-300">Tamil title<input required maxLength={200} value={form.titleTamil} onChange={(event) => setForm((current) => ({ ...current, titleTamil: event.target.value }))} className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white" /></label>
            <label className="block space-y-1 text-xs text-slate-300">English title<input maxLength={200} value={form.titleEnglish} onChange={(event) => setForm((current) => ({ ...current, titleEnglish: event.target.value }))} className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white" /></label>
            <label className="block space-y-1 text-xs text-slate-300">Chapter content<textarea required rows={12} value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm leading-6 text-white" /></label>
            <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={form.published} onChange={(event) => setForm((current) => ({ ...current, published: event.target.checked }))} /> Publish chapter</label>
            <footer className="flex justify-end gap-2"><button type="button" onClick={() => { setEditing(null); setIsEditorOpen(false); }} disabled={saving} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-bold disabled:opacity-50">{saving ? "Saving…" : "Save chapter"}</button></footer>
          </form>
        </div>
      )}

      {preview && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-3 sm:p-6"><section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 p-6 text-white"><header className="flex items-start justify-between"><div><p className="text-xs text-violet-300">Chapter {preview.chapterNumber}</p><h2 className="mt-1 text-xl font-bold">{preview.titleTamil}</h2></div><button type="button" onClick={() => setPreview(null)} aria-label="Close preview" className="rounded-lg p-2 text-slate-400 hover:bg-white/5"><X className="h-4 w-4" /></button></header><div className="mt-5 whitespace-pre-wrap text-sm leading-8 text-slate-200">{preview.content}</div></section></div>}
    </section>
  );
}
