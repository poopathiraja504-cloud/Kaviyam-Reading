import { useState } from "react";
import { UploadCloud } from "lucide-react";
import type { FirestoreBook } from "../types/firestore";
import { saveBook } from "../services/bookService";
import { uploadBookFile, uploadCover, uploadNewsThumbnail } from "../services/uploadService";
import { verifyTurnstileToken } from "../services/turnstileService";
import TurnstileChallenge from "./TurnstileChallenge";
import { publishNotification } from "../services/notificationService";
import { saveNewsLink } from "../services/newsService";

interface AdminBookUploadProps {
  uid: string;
  onSaved: (book: FirestoreBook) => void;
}

const contentTypes: Array<{ value: FirestoreBook["contentType"]; label: string }> = [
  { value: "book", label: "தமிழ் நூல்" },
  { value: "novel", label: "நாவல்" },
  { value: "short_story", label: "சிறுகதை" },
  { value: "poetry", label: "கவிதை" },
  { value: "politics", label: "அரசியல்" },
  { value: "history", label: "வரலாறு" },
  { value: "article", label: "கட்டுரை" },
  { value: "news_link", label: "செய்தி இணைப்பு" },
];

export default function AdminBookUpload({ uid, onSaved }: AdminBookUploadProps) {
  const [titleTamil, setTitleTamil] = useState("");
  const [titleEnglish, setTitleEnglish] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [descriptionTamil, setDescriptionTamil] = useState("");
  const [contentTamil, setContentTamil] = useState("");
  const [category, setCategory] = useState<FirestoreBook["contentType"]>("book");
  const [publisher, setPublisher] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [licenseType, setLicenseType] = useState<FirestoreBook["licenseType"]>("public_domain");
  const [licenseUrl, setLicenseUrl] = useState("");
  const [allowDownload, setAllowDownload] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [price, setPrice] = useState<10 | 20 | 30 | 50>(10);
  const [allowOnlineReading, setAllowOnlineReading] = useState(true);
  const [published, setPublished] = useState(false);
  const [cover, setCover] = useState<File | null>(null);
  const [document, setDocument] = useState<File | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [notificationWarning, setNotificationWarning] = useState<string | null>(null);
  const isNewsLink = category === "news_link";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    if (!titleTamil.trim() || (!isNewsLink && !authorName.trim()) || !descriptionTamil.trim()) {
      setError("தமிழ் தலைப்பு, ஆசிரியர்/மூலம் மற்றும் விளக்கத்தை நிரப்பவும்.");
      return;
    }
    if (!isNewsLink && !document && !contentTamil.trim()) {
      setError("PDF/EPUB கோப்பையோ அல்லது தமிழ் உள்ளடக்கத்தையோ சேர்க்கவும்.");
      return;
    }
    if (isNewsLink && document) {
      setError("செய்தி இணைப்புக்கு PDF கோப்பு சேர்க்க வேண்டாம்.");
      return;
    }
    if (!isNewsLink && allowDownload && !document) {
      setError("பதிவிறக்க அனுமதிக்க கோப்பு அவசியம்.");
      return;
    }
    if (isPaid && contentTamil.trim()) {
      setError("கட்டண நூலின் முழு உள்ளடக்கத்தை Firestore-இல் சேமிக்க வேண்டாம்; PDF கோப்பாகப் பதிவேற்றவும்.");
      return;
    }
    if (!sourceName.trim() || !sourceUrl.trim() || !licenseUrl.trim()) {
      setError("உள்ளடக்க மூலமும் உரிம விவர இணைப்பும் கட்டாயம்.");
      return;
    }
    try {
      const source = new URL(sourceUrl);
      const license = new URL(licenseUrl);
      if (!["http:", "https:"].includes(source.protocol) || !["http:", "https:"].includes(license.protocol)) {
        setError("மூல மற்றும் உரிம இணைப்புகள் HTTP அல்லது HTTPS ஆக இருக்க வேண்டும்.");
        return;
      }
    } catch {
      setError("மூல மற்றும் உரிம இணைப்புகளைச் சரிபார்க்கவும்.");
      return;
    }
    if (!token) {
      setError("தொடர்வதற்கு பாதுகாப்புச் சரிபார்ப்பை முடிக்கவும்.");
      return;
    }

    setBusy(true);
    try {
      await verifyTurnstileToken(token, "admin_upload");
      setToken(null);
      setResetKey((key) => key + 1);
      const id = crypto.randomUUID();
      let coverPath: string | undefined;
      let filePath: string | undefined;

      if (cover) {
        const uploadThumbnail = isNewsLink ? uploadNewsThumbnail : uploadCover;
        coverPath = await uploadThumbnail(id, cover, (fraction) => setProgress(Math.round(fraction * (document ? 45 : 90))));
      }
      if (document) {
        const start = cover ? 50 : 0;
        filePath = await uploadBookFile(id, document, (fraction) => setProgress(start + Math.round(fraction * (cover ? 45 : 90))));
      }

      if (isNewsLink) {
        await saveNewsLink(id, {
          headline: titleTamil.trim(),
          summary: descriptionTamil.trim(),
          sourceName: sourceName.trim(),
          sourceUrl: sourceUrl.trim(),
          category: "செய்திகள்",
          ...(coverPath ? { thumbnailPath: coverPath } : {}),
          published,
          licenseType,
          licenseUrl: licenseUrl.trim(),
        }, uid);
      } else {
        const book: Omit<FirestoreBook, "id" | "createdAt" | "updatedAt"> = {
          titleTamil: titleTamil.trim(),
          ...(titleEnglish.trim() ? { titleEnglish: titleEnglish.trim() } : {}),
          slug: `${titleTamil.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "")}-${id.slice(0, 8)}`,
          authorId: authorName.trim().toLowerCase().replace(/\s+/g, "-"),
          authorName: authorName.trim(),
          descriptionTamil: descriptionTamil.trim(),
          ...(contentTamil.trim() ? { contentTamil: contentTamil.trim() } : {}),
          contentType: category,
          categoryIds: [category],
          tags: [],
          ...(publisher.trim() ? { publisher: publisher.trim() } : {}),
          language: "ta",
          ...(coverPath ? { coverPath } : {}),
          ...(filePath ? { filePath, fileType: "pdf" as const, fileSize: document?.size } : {}),
          licenseType,
          licenseUrl: licenseUrl.trim(),
          sourceName: sourceName.trim(),
          sourceUrl: sourceUrl.trim(),
          copyrightStatus: licenseType === "public_domain" ? "public_domain" : licenseType === "cc" ? "cc" : licenseType === "licensed" ? "licensed" : "cleared",
          allowOnlineReading,
          allowDownload,
          isPaid,
          ...(isPaid ? { price } : {}),
          accessLevel: "public",
          featured: false,
          published,
          createdBy: uid,
        };

        await saveBook(id, book, uid);
        onSaved({ ...book, id });
      }
      setProgress(100);
      setSuccess(true);
      setNotificationWarning(null);
      if (published) {
        const notificationType = category === "novel"
          ? "new_novel"
          : category === "poetry"
            ? "new_poem"
            : ["news_link", "current_affairs", "politics"].includes(category)
              ? "news_update"
              : "new_book";
        try {
          await publishNotification({
            type: notificationType,
            title: `புதிய உள்ளடக்கம்: ${titleTamil.trim()}`,
            body: descriptionTamil.trim().slice(0, 900),
            url: isNewsLink ? "/news" : `/book/${id}`,
          });
        } catch (reason) {
          console.error("Content saved but notification delivery failed:", reason);
          setNotificationWarning("உள்ளடக்கம் வெளியிடப்பட்டது; அறிவிப்பு அனுப்பப்படவில்லை. Netlify Firebase service account அமைப்பைச் சரிபார்க்கவும்.");
        }
      }
      setTitleTamil("");
      setTitleEnglish("");
      setAuthorName("");
      setDescriptionTamil("");
      setContentTamil("");
      setPublisher("");
      setSourceName("");
      setSourceUrl("");
      setLicenseUrl("");
      setAllowDownload(false);
      setIsPaid(false);
      setCover(null);
      setDocument(null);
    } catch (reason) {
      console.error("Admin content upload failed:", reason);
      setError(reason instanceof Error ? reason.message : "பதிவேற்றம் தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.");
      setToken(null);
      setResetKey((key) => key + 1);
    } finally {
      setBusy(false);
      window.setTimeout(() => setProgress(0), 1200);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-[#E2DDD5] bg-white p-5 sm:p-6">
      <div>
        <h3 className="font-serif text-xl font-bold text-[#3B0B12]">தமிழ் உள்ளடக்கம் சேர்க்க</h3>
        <p className="mt-1 text-xs text-stone-600">பதிப்புரிமை அனுமதி மற்றும் மூல விவரங்கள் சரிபார்க்கப்பட்ட பிறகே வெளியிடவும்.</p>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">உள்ளடக்கம் சேமிக்கப்பட்டது.</p>}
      {notificationWarning && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{notificationWarning}</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          தமிழ் தலைப்பு *
          <input required value={titleTamil} onChange={(event) => setTitleTamil(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          ஆங்கிலத் தலைப்பு
          <input value={titleEnglish} onChange={(event) => setTitleEnglish(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          {!isNewsLink ? "ஆசிரியர் *" : "செய்தி மூலம்"}
          <input required={!isNewsLink} value={authorName} onChange={(event) => setAuthorName(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          வகை *
          <select value={category} onChange={(event) => {
            const nextCategory = event.target.value as FirestoreBook["contentType"];
            setCategory(nextCategory);
            if (nextCategory === "news_link") {
              setAllowDownload(false);
              setDocument(null);
            }
          }} className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
            {contentTypes.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700 sm:col-span-2">
          விளக்கம் *
          <textarea required value={descriptionTamil} onChange={(event) => setDescriptionTamil(event.target.value)} rows={3} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700 sm:col-span-2">
          தமிழ் உள்ளடக்கம் (விருப்பம்)
          <textarea value={contentTamil} onChange={(event) => setContentTamil(event.target.value)} rows={5} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          பதிப்பகம்
          <input value={publisher} onChange={(event) => setPublisher(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          மூலத்தின் பெயர் *
          <input required value={sourceName} onChange={(event) => setSourceName(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          மூல இணைப்பு *
          <input required type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          உரிம வகை *
          <select value={licenseType} onChange={(event) => setLicenseType(event.target.value as FirestoreBook["licenseType"])} className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
            <option value="public_domain">பொது உரிமம் (Public domain)</option>
            <option value="cc">Creative Commons</option>
            <option value="original">சொந்தப் படைப்பு</option>
            <option value="licensed">உரிமம் பெற்றது</option>
          </select>
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700 sm:col-span-2">
          உரிம விவர இணைப்பு *
          <input required type="url" value={licenseUrl} onChange={(event) => setLicenseUrl(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          அட்டை படம் (JPEG, PNG, WebP; அதிகபட்சம் 5 MB)
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setCover(event.target.files?.[0] || null)} className="block w-full text-xs" />
        </label>
        <label className="space-y-1 text-xs font-semibold text-stone-700">
          நூல் கோப்பு (PDF; அதிகபட்சம் 100 MB)
          <input type="file" accept="application/pdf" disabled={isNewsLink} onChange={(event) => setDocument(event.target.files?.[0] || null)} className="block w-full text-xs disabled:opacity-40" />
        </label>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-stone-700">
        <label className="flex items-center gap-2"><input type="checkbox" checked={allowOnlineReading} onChange={(event) => setAllowOnlineReading(event.target.checked)} /> ஆன்லைனில் வாசிக்க அனுமதி</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={allowDownload} disabled={isNewsLink} onChange={(event) => setAllowDownload(event.target.checked)} /> பதிவிறக்க அனுமதி</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={isPaid} disabled={isNewsLink} onChange={(event) => setIsPaid(event.target.checked)} /> கட்டண நூல்</label>
        {isPaid && (
          <label className="flex items-center gap-2">
            விலை
            <select value={price} onChange={(event) => setPrice(Number(event.target.value) as 10 | 20 | 30 | 50)} className="rounded-lg border border-stone-300 bg-white px-2 py-1">
              {[10, 20, 30, 50].map((amount) => <option key={amount} value={amount}>₹{amount}</option>)}
            </select>
          </label>
        )}
        <label className="flex items-center gap-2"><input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} /> உடனே வெளியிடு</label>
      </div>

      <TurnstileChallenge action="admin_upload" resetKey={resetKey} onToken={setToken} />
      {busy && (
        <div className="space-y-1" role="status" aria-live="polite">
          <div className="h-2 overflow-hidden rounded-full bg-stone-200"><div className="h-full bg-[#7A1F2B] transition-all" style={{ width: `${progress}%` }} /></div>
          <p className="text-xs text-stone-600">பதிவேற்றம்: {progress}%</p>
        </div>
      )}
      <button type="submit" disabled={busy || !token || !import.meta.env.VITE_TURNSTILE_SITE_KEY} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#3B0B12] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
        <UploadCloud className="h-4 w-4" />
        {busy ? "பதிவேற்றுகிறது..." : isNewsLink ? "செய்தியைச் சேமி" : "நூலைச் சேமி"}
      </button>
    </form>
  );
}
