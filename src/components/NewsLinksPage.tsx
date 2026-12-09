import { useEffect, useState } from "react";
import { ExternalLink, Newspaper } from "lucide-react";
import { getDownloadURL, ref } from "firebase/storage";
import { storage } from "../config/firebase";
import { getNewsLinks, type NewsLinkRecord } from "../services/newsService";

interface DisplayNewsLink extends NewsLinkRecord {
  thumbnailUrl?: string;
}

function displayDate(value: unknown) {
  const dateValue = value as { toDate?: () => Date } | Date | null;
  const date = dateValue instanceof Date
    ? dateValue
    : dateValue && typeof dateValue.toDate === "function"
      ? dateValue.toDate()
      : null;
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat("ta-IN", { dateStyle: "medium" }).format(date)
    : "";
}

function safeExternalUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export default function NewsLinksPage() {
  const [items, setItems] = useState<DisplayNewsLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getNewsLinks()
      .then(async (records) => Promise.all(records.map(async (record) => {
        if (!record.thumbnailPath) return record;
        try {
          return { ...record, thumbnailUrl: await getDownloadURL(ref(storage, record.thumbnailPath)) };
        } catch (reason) {
          console.error(`Could not load news thumbnail ${record.id}:`, reason);
          return record;
        }
      })))
      .then((records) => { if (active) setItems(records); })
      .catch((reason: unknown) => {
        console.error("Could not load Tamil news links:", reason);
        if (active) setError("செய்தி இணைப்புகளை இப்போது ஏற்ற முடியவில்லை.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <section className="mx-auto max-w-6xl space-y-6 pb-12">
      <header className="rounded-3xl bg-gradient-to-br from-[#132238] to-[#263B54] p-7 text-white shadow-lg sm:p-9">
        <p className="mb-2 inline-flex items-center gap-2 text-sm text-amber-200"><Newspaper className="h-4 w-4" /> செய்தி இணைப்புகள்</p>
        <h1 className="font-serif text-3xl font-bold sm:text-4xl">தமிழ் நடப்பு நிகழ்வுகள்</h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-200">மூலச் செய்தியை வெளியிட்ட தளத்தில் வாசிக்கவும். இங்கு தலைப்பும் சுருக்கமும் மட்டுமே பகிரப்படுகின்றன.</p>
      </header>

      {loading && <p className="rounded-2xl bg-white p-6 text-sm text-stone-600">செய்திகள் ஏற்றப்படுகின்றன...</p>}
      {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">வெளியிடப்பட்ட செய்தி இணைப்புகள் இன்னும் இல்லை.</p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => {
          const sourceUrl = safeExternalUrl(item.sourceUrl);
          return (
          <article key={item.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            {item.thumbnailUrl && <img src={item.thumbnailUrl} alt="" loading="lazy" className="h-48 w-full object-cover" />}
            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-900">{item.category}</span>
                <span>{item.sourceName}</span>
                {displayDate(item.publishedAt) && <time>{displayDate(item.publishedAt)}</time>}
              </div>
              <h2 className="font-serif text-xl font-bold text-[#132238]">{item.headline}</h2>
              <p className="text-sm leading-7 text-stone-700">{item.summary}</p>
              {sourceUrl ? (
                <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 font-semibold text-[#7A1F2B] underline-offset-4 hover:underline">
                  முழுச் செய்தியைப் படிக்க <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  <span className="sr-only">(வெளிப்புற இணையதளம்)</span>
                </a>
              ) : (
                <p className="text-sm text-stone-500">இந்தச் செய்திக்கான இணைப்பு சரிபார்க்கப்படவில்லை.</p>
              )}
            </div>
          </article>
          );
        })}
      </div>
    </section>
  );
}
