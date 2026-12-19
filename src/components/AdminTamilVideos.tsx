import { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { Plus, Trash2, Pencil } from "lucide-react";
import { auth, db } from "../firebase";
import { extractYouTubeVideoId, toTamilVideo, type TamilVideoType } from "../services/tamilVideoService";

const VIDEO_CATEGORIES = ["Literature", "History", "Culture", "Poetry & Writers", "Politics", "Education", "Entertainment"];

export default function AdminTamilVideos({ collectionName = "tamil_videos" }: { collectionName?: "tamil_videos" | "tamil_shorts" }) {
  const [videos, setVideos] = useState<TamilVideoType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<TamilVideoType | null>(null);
  const [form, setForm] = useState({ title: "", description: "", youtubeUrl: "", thumbnailUrl: "", category: "Literature", subCategory: "", channelName: "", published: true, featured: false });

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const snapshot = await getDocs(query(collection(db, collectionName), orderBy("createdAt", "desc")));
      setVideos(snapshot.docs.map((item) => toTamilVideo(item.id, item.data())));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load videos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [collectionName]);

  const reset = () => {
    setEditing(null);
    setForm({ title: "", description: "", youtubeUrl: "", thumbnailUrl: "", category: "Literature", subCategory: "", channelName: "", published: true, featured: false });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    const youtubeVideoId = extractYouTubeVideoId(form.youtubeUrl);
    if (!youtubeVideoId) {
      setError("Enter a valid YouTube video or Shorts URL.");
      return;
    }
    if (!auth.currentUser) {
      setError("Sign in with an administrator account.");
      return;
    }

    const payload = {
      title: form.title.trim(), description: form.description.trim(), youtubeUrl: form.youtubeUrl.trim(), youtubeVideoId,
      thumbnailUrl: form.thumbnailUrl.trim() || `https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`,
      category: form.category, subCategory: form.subCategory.trim(), channelName: form.channelName.trim() || "YouTube",
      published: form.published, featured: form.featured, updatedAt: serverTimestamp(),
    };

    try {
      if (editing) {
        await updateDoc(doc(db, collectionName, editing.id), payload);
      } else {
        await addDoc(collection(db, collectionName), { ...payload, createdAt: serverTimestamp(), createdBy: auth.currentUser.uid });
      }
      reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the video");
    }
  };

  const remove = async (video: TamilVideoType) => {
    if (!window.confirm(`Delete “${video.title}”?`)) return;
    try {
      await deleteDoc(doc(db, collectionName, video.id));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the video");
    }
  };

  const edit = (video: TamilVideoType) => {
    setEditing(video);
    setForm({ title: video.title, description: video.description, youtubeUrl: video.youtubeUrl, thumbnailUrl: video.thumbnailUrl, category: video.category, subCategory: video.subCategory || "", channelName: video.channelName, published: video.published, featured: video.featured === true });
  };

  return (
    <section className="space-y-5">
      <header><p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">Content management</p><h2 className="mt-1 text-2xl font-bold text-white">{collectionName === "tamil_shorts" ? "Tamil Shorts" : "Tamil video library"}</h2></header>
      {error && <div role="alert" className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] px-4 py-3 text-sm text-amber-100">{error}</div>}

      <form onSubmit={save} className="grid gap-3 rounded-2xl border border-white/10 bg-slate-950/50 p-4 sm:grid-cols-2">
        <label className="text-xs text-slate-300">Title<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none" /></label>
        <label className="text-xs text-slate-300">YouTube URL<input required value={form.youtubeUrl} onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none" /></label>
        <label className="text-xs text-slate-300">Channel name<input value={form.channelName} onChange={(e) => setForm({ ...form, channelName: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none" /></label>
        <label className="text-xs text-slate-300">Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white">{VIDEO_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="text-xs text-slate-300">Subcategory<input value={form.subCategory} onChange={(e) => setForm({ ...form, subCategory: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none" /></label>
        <label className="text-xs text-slate-300">Thumbnail URL (optional)<input value={form.thumbnailUrl} onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none" /></label>
        <label className="text-xs text-slate-300 sm:col-span-2">Description<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none" /></label>
        <div className="flex flex-wrap gap-5 sm:col-span-2"><label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} />Published</label>{collectionName === "tamil_videos" && <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />Featured</label>}</div>
        <div className="flex gap-2 sm:col-span-2"><button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-bold text-white"><Plus className="h-4 w-4" />{editing ? "Save changes" : "Add video"}</button>{editing && <button type="button" onClick={reset} className="rounded-lg border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300">Cancel</button>}</div>
      </form>

      {loading ? <p className="text-sm text-slate-400">Loading…</p> : <div className="grid gap-3 sm:grid-cols-2"><p className="sr-only">{videos.length} items</p>{videos.map((video) => <article key={video.id} className="flex gap-3 rounded-xl border border-white/10 bg-slate-950/40 p-3"><img src={video.thumbnailUrl || `https://i.ytimg.com/vi/${video.youtubeVideoId}/default.jpg`} alt="" className="h-16 w-28 rounded-lg object-cover" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-white">{video.title}</p><p className="mt-1 text-xs text-slate-400">{video.category} · {video.published ? "Published" : "Draft"}</p></div><div className="flex shrink-0 gap-1"><button type="button" onClick={() => edit(video)} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-slate-300" aria-label="Edit"><Pencil className="h-4 w-4" /></button><button type="button" onClick={() => void remove(video)} className="grid h-9 w-9 place-items-center rounded-lg border border-red-300/20 text-red-300" aria-label="Delete"><Trash2 className="h-4 w-4" /></button></div></article>)}</div>}
    </section>
  );
}
