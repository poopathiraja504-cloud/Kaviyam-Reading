import { useEffect, useMemo, useState } from "react";
import { ExternalLink, LoaderCircle, Play, Search, X } from "lucide-react";
import { getPublishedTamilVideos, extractYouTubeVideoId, type TamilVideoType } from "../services/tamilVideoService";
import { Language } from "../utils/i18n";

const CATEGORIES = [
  "All", "Literature", "History", "Culture", "Poetry & Writers", "Politics", "Education",
];

export default function TamilVideoLibrary({ lang }: { lang: Language }) {
  const ta = lang === "ta";
  const [videos, setVideos] = useState<TamilVideoType[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selected, setSelected] = useState<TamilVideoType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let active = true;
    getPublishedTamilVideos("tamil_videos", 60)
      .then((items) => active && setVideos(items))
      .catch((err) => active && setError(err instanceof Error ? err.message : "Could not load videos"))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.body.style.overflow = selected ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [selected]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return videos.filter((video) => {
      const categoryMatch = category === "All" || video.category === category;
      const textMatch = !term || `${video.title} ${video.description} ${video.channelName}`.toLowerCase().includes(term);
      return categoryMatch && textMatch;
    });
  }, [videos, search, category]);

  const runYouTubeSearch = async () => {
    const term = search.trim();
    if (!term) return;
    setSearching(true);
    setError("");
    try {
      const response = await fetch(`/api/youtube/search?q=${encodeURIComponent(term)}&type=video&maxResults=24`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "YouTube search is unavailable");
      const results: TamilVideoType[] = (data.items || []).map((item: any) => ({
        id: item.id?.videoId || item.id,
        title: item.snippet?.title || "Tamil video",
        description: item.snippet?.description || "",
        youtubeVideoId: item.id?.videoId || item.id,
        youtubeUrl: `https://www.youtube.com/watch?v=${item.id?.videoId || item.id}`,
        thumbnailUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || "",
        category,
        channelName: item.snippet?.channelTitle || "YouTube",
        published: true,
      })).filter((item: TamilVideoType) => extractYouTubeVideoId(item.youtubeUrl));
      setVideos(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "YouTube search failed");
    } finally {
      setSearching(false);
    }
  };

  const related = selected ? videos.filter((video) => video.id !== selected.id && (video.category === selected.category || video.title.toLowerCase().includes(selected.category.toLowerCase().split(" ")[0]))).slice(0, 4) : [];

  return (
    <main className="min-h-[70vh] space-y-6 px-3 pb-12 sm:px-5">
      <header className="overflow-hidden rounded-[28px] border border-violet-300/10 bg-[linear-gradient(135deg,#17102d,#25174a_55%,#0d1b3a)] px-5 py-8 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-amber-300">Kaviyam Reading</p>
        <h1 className="mt-2 text-3xl font-black text-white sm:text-4xl">{ta ? "தமிழ் காணொளிகள்" : "Tamil Video Library"}</h1>
        <p className="mt-2 max-w-2xl text-sm text-violet-100/75">{ta ? "தமிழ் இலக்கியம், வரலாறு, கலாசாரம் மற்றும் கல்வி காணொளிகள்." : "Tamil literature, history, culture and education videos."}</p>
      </header>

      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Video categories">
          {CATEGORIES.map((item) => (
            <button key={item} type="button" onClick={() => setCategory(item)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${category === item ? "bg-violet-600 text-white shadow-lg shadow-violet-950/30" : "border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]"}`}>
              {ta ? ({ All: "அனைத்தும்", Literature: "இலக்கியம்", History: "வரலாறு", Culture: "கலாசாரம்", "Poetry & Writers": "கவிஞர்கள்", Politics: "அரசியல்", Education: "கல்வி" } as Record<string, string>)[item] : item}
            </button>
          ))}
        </div>
        <form onSubmit={(event) => { event.preventDefault(); runYouTubeSearch(); }} className="flex min-w-0 rounded-xl border border-white/10 bg-slate-950/60 p-1.5 lg:w-[380px]">
          <label className="sr-only" htmlFor="tamil-video-search">Search</label>
          <Search className="ml-2 mt-2 h-4 w-4 shrink-0 text-slate-500" />
          <input id="tamil-video-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={ta ? "தமிழ் காணொளி தேடு" : "Search Tamil videos"} className="min-w-0 flex-1 bg-transparent px-3 text-sm text-white outline-none placeholder:text-slate-500" />
          <button type="submit" disabled={searching} className="rounded-lg bg-amber-400 px-3 py-2 text-xs font-black text-slate-950 disabled:opacity-60">{searching ? <LoaderCircle className="h-4 w-4 animate-spin" /> : ta ? "தேடு" : "Search"}</button>
        </form>
      </section>

      {loading && <div className="grid place-items-center py-20 text-violet-300"><LoaderCircle className="h-8 w-8 animate-spin" /></div>}
      {!loading && error && <div role="alert" className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] px-4 py-3 text-sm text-amber-100">{error}</div>}
      {!loading && filtered.length === 0 && !error && <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center text-sm text-slate-400">{ta ? "காணொளிகள் இன்னும் சேர்க்கப்படவில்லை." : "No videos have been published yet."}</div>}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {filtered.map((video) => (
          <article key={video.id} className="group overflow-hidden rounded-2xl border border-white/10 bg-slate-950/55 transition hover:-translate-y-1 hover:border-violet-300/30">
            <button type="button" onClick={() => setSelected(video)} className="relative block aspect-video w-full overflow-hidden bg-slate-900" aria-label={`Play ${video.title}`}>
              {video.thumbnailUrl || video.youtubeVideoId ? <img src={video.thumbnailUrl || `https://i.ytimg.com/vi/${video.youtubeVideoId}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <div className="h-full w-full bg-slate-900" />}
              <span className="absolute inset-0 grid place-items-center bg-slate-950/15"><span className="grid h-12 w-12 place-items-center rounded-full bg-violet-600 text-white shadow-xl ring-4 ring-white/10"><Play className="h-5 w-5 fill-current" /></span></span>
            </button>
            <div className="p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-violet-300">{video.category}</p>
              <h2 className="mt-1 line-clamp-2 min-h-11 text-sm font-bold leading-5 text-white">{video.title}</h2>
              <p className="mt-2 text-xs text-slate-400">{video.channelName}</p>
            </div>
          </article>
        ))}
      </section>

      {selected && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/95 p-3 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-label={selected.title}>
          <div className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-white/10 bg-[#0b1020] shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
              <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-300">{selected.category}</p><h2 className="mt-1 truncate text-base font-bold text-white sm:text-lg">{selected.title}</h2></div>
              <button type="button" onClick={() => setSelected(null)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 text-slate-300 hover:bg-white/10" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="p-3 sm:p-5">
              {selected.youtubeVideoId ? <iframe className="aspect-video w-full rounded-xl bg-black" src={`https://www.youtube.com/embed/${selected.youtubeVideoId}?rel=0&playsinline=1&enablejsapi=1`} title={selected.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <div className="rounded-xl bg-slate-900 p-8 text-center text-sm text-slate-400">{ta ? "இந்த காணொளி கிடைக்கவில்லை." : "This video is unavailable."}</div>}
              <div className="mt-4"><p className="text-sm font-bold text-violet-200">{selected.channelName}</p><p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-300">{selected.description || (ta ? "விளக்கம் இல்லை." : "No description available.")}</p></div>
              {related.length > 0 && <section className="mt-6"><h3 className="mb-3 text-sm font-bold text-white">{ta ? "தொடர்புடைய காணொளிகள்" : "Related videos"}</h3><div className="grid gap-3 sm:grid-cols-2">{related.map((video) => <button type="button" key={video.id} onClick={() => setSelected(video)} className="flex gap-3 rounded-xl border border-white/10 p-2 text-left hover:bg-white/[0.04]"><img src={video.thumbnailUrl || `https://i.ytimg.com/vi/${video.youtubeVideoId}/mqdefault.jpg`} alt="" className="h-16 w-28 rounded-lg object-cover" /><span className="min-w-0"><span className="line-clamp-2 text-xs font-bold text-white">{video.title}</span><span className="mt-1 block truncate text-[11px] text-slate-400">{video.channelName}</span></span></button>)}</div></section>}
              {selected.youtubeUrl && <a href={selected.youtubeUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white">YouTube <ExternalLink className="h-3.5 w-3.5" /></a>}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
