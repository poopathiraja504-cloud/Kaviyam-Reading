import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Heart, LoaderCircle, Pause, Play, Search, Share2, Volume2, VolumeX, X } from "lucide-react";
import { getPublishedTamilVideos, type TamilVideoType } from "../services/tamilVideoService";
import { Language } from "../utils/i18n";

const CATEGORIES = ["All", "Literature", "History", "Politics", "Culture", "Education", "Entertainment"];

export default function TamilShorts({ lang }: { lang: Language }) {
  const ta = lang === "ta";
  const [videos, setVideos] = useState<TamilVideoType[]>([]);
  const [index, setIndex] = useState(0);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const touchStart = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    getPublishedTamilVideos("tamil_shorts", 60)
      .then((items) => active && setVideos(items))
      .catch((err) => active && setError(err instanceof Error ? err.message : "Could not load Shorts"))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const filtered = videos.filter((video) => {
    const categoryMatch = category === "All" || video.category === category;
    const term = query.trim().toLowerCase();
    const searchMatch = !term || `${video.title} ${video.description} ${video.channelName}`.toLowerCase().includes(term);
    return categoryMatch && searchMatch;
  });

  useEffect(() => { setIndex(0); }, [category, query]);

  const active = filtered[index] || null;
  const move = (delta: number) => {
    if (!filtered.length) return;
    setIndex((current) => Math.max(0, Math.min(filtered.length - 1, current + delta)));
    setPlaying(true);
  };

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 20) return;
      move(event.deltaY > 0 ? 1 : -1);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, [filtered.length]);

  const runYouTubeSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    setSearching(true);
    setError("");
    try {
      const response = await fetch(`/api/youtube/search?q=${encodeURIComponent(term)}&type=short&maxResults=24`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "YouTube search is unavailable.");
      const results: TamilVideoType[] = (data.items || []).map((item: any) => {
        const youtubeVideoId = item.id?.videoId || item.id || "";
        return {
          id: youtubeVideoId,
          title: item.snippet?.title || "Tamil Short",
          description: item.snippet?.description || "",
          youtubeVideoId,
          youtubeUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
          thumbnailUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || "",
          category: category === "All" ? "Literature" : category,
          channelName: item.snippet?.channelTitle || "YouTube",
          published: true,
        };
      }).filter((item: TamilVideoType) => /^[a-zA-Z0-9_-]{11}$/.test(item.youtubeVideoId));
      setVideos(results);
      setIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "YouTube search failed.");
    } finally {
      setSearching(false);
    }
  };

  const share = async () => {
    if (!active) return;
    const url = `https://www.youtube.com/watch?v=${active.youtubeVideoId}`;
    try {
      if (navigator.share) await navigator.share({ title: active.title, url });
      else await navigator.clipboard.writeText(url);
    } catch (_) {}
  };

  return (
    <main className="min-h-[78vh] bg-slate-950 px-2 pb-6 sm:px-5">
      <header className="mx-auto max-w-5xl py-5">
        <div className="flex items-end justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.24em] text-violet-300">Kaviyam Reading</p><h1 className="mt-1 text-2xl font-black text-white sm:text-3xl">{ta ? "தமிழ் Shorts" : "Tamil Shorts"}</h1></div>
          <form onSubmit={runYouTubeSearch} className="flex w-[180px] items-center rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1 sm:w-[280px]"><Search className="h-4 w-4 shrink-0 text-slate-500" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={ta ? "தேடு" : "Search Shorts"} className="min-w-0 flex-1 bg-transparent px-2 py-1 text-sm text-white outline-none placeholder:text-slate-500" /><button type="submit" disabled={searching} className="text-xs font-bold text-violet-300 disabled:opacity-50">{searching ? <LoaderCircle className="h-4 w-4 animate-spin" /> : ta ? "தேடு" : "Go"}</button></form>
        </div>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className={`shrink-0 rounded-full px-3 py-2 text-xs font-bold ${category === item ? "bg-violet-600 text-white" : "border border-white/10 text-slate-300"}`}>{ta ? ({ All: "அனைத்தும்", Literature: "இலக்கியம்", History: "வரலாறு", Politics: "அரசியல்", Culture: "கலாசாரம்", Education: "கல்வி", Entertainment: "பொழுதுபோக்கு" } as Record<string, string>)[item] : item}</button>)}
        </div>
      </header>

      {loading && <div className="grid place-items-center py-24 text-violet-300"><LoaderCircle className="h-8 w-8 animate-spin" /></div>}
      {!loading && error && <div role="alert" className="mx-auto max-w-2xl rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-sm text-amber-100">{error}</div>}
      {!loading && !error && !active && <div className="mx-auto max-w-xl rounded-2xl border border-white/10 p-12 text-center text-sm text-slate-400">{ta ? "Shorts காணொளிகள் சேர்க்கப்படவில்லை." : "No Shorts have been published yet."}</div>}

      {active && (
        <section className="mx-auto flex max-w-5xl justify-center gap-3" onTouchStart={(event) => { touchStart.current = event.touches[0].clientY; }} onTouchEnd={(event) => { if (touchStart.current === null) return; const delta = touchStart.current - event.changedTouches[0].clientY; if (Math.abs(delta) > 50) move(delta > 0 ? 1 : -1); touchStart.current = null; }}>
          <div className="relative aspect-[9/16] max-h-[calc(100vh-190px)] w-full max-w-[390px] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
            {playing ? <iframe key={active.youtubeVideoId} className="h-full w-full" src={`https://www.youtube.com/embed/${active.youtubeVideoId}?autoplay=1&mute=${muted ? 1 : 0}&playsinline=1&rel=0&controls=1`} title={active.title} allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <div className="grid h-full w-full place-items-center"><img src={active.thumbnailUrl || `https://i.ytimg.com/vi/${active.youtubeVideoId}/hqdefault.jpg`} alt="" className="h-full w-full object-cover opacity-70" /><span className="absolute grid h-16 w-16 place-items-center rounded-full bg-violet-600 text-white"><Play className="h-7 w-7 fill-current" /></span></div>}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-slate-950 to-transparent" />
            <div className="absolute bottom-4 left-4 right-16 text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">{active.category}</p>
              <h2 className="mt-1 line-clamp-2 text-base font-black">{active.title}</h2>
              <p className="mt-1 text-xs text-violet-100">{active.channelName}</p>
              {active.description && <p className="mt-2 line-clamp-2 text-xs text-slate-300">{active.description}</p>}
            </div>
          </div>

          <aside className="hidden flex-col items-center justify-end gap-3 pb-3 sm:flex">
            <button type="button" onClick={() => setPlaying((value) => !value)} className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-slate-900 text-white" aria-label={playing ? "Pause" : "Play"}>{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}</button>
            <button type="button" onClick={() => setMuted((value) => !value)} className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-slate-900 text-white" aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</button>
            <button type="button" onClick={() => setLiked((value) => ({ ...value, [active.id]: !value[active.id] }))} className={`grid h-11 w-11 place-items-center rounded-full border border-white/10 ${liked[active.id] ? "bg-pink-500 text-white" : "bg-slate-900 text-slate-300"}`} aria-label="Like"><Heart className={`h-4 w-4 ${liked[active.id] ? "fill-current" : ""}`} /></button>
            <button type="button" onClick={() => setSaved((value) => ({ ...value, [active.id]: !value[active.id] }))} className={`rounded-full border px-3 py-2 text-[10px] font-bold ${saved[active.id] ? "border-amber-300 bg-amber-300 text-slate-950" : "border-white/10 bg-slate-900 text-slate-300"}`}>{ta ? "சேமி" : "Save"}</button>
            <button type="button" onClick={share} className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-slate-900 text-white" aria-label="Share"><Share2 className="h-4 w-4" /></button>
            <button type="button" onClick={() => move(-1)} disabled={index === 0} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-slate-900 text-white disabled:opacity-30" aria-label="Previous"><ChevronUp className="h-4 w-4" /></button>
            <button type="button" onClick={() => move(1)} disabled={index >= filtered.length - 1} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-slate-900 text-white disabled:opacity-30" aria-label="Next"><ChevronDown className="h-4 w-4" /></button>
          </aside>
        </section>
      )}
    </main>
  );
}
