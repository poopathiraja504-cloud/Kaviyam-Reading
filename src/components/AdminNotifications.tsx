import { useState } from "react";
import { Megaphone } from "lucide-react";
import { publishNotification } from "../services/notificationService";

export default function AdminNotifications() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    setError(null);
    try {
      const result = await publishNotification({
        type: "admin_announcement",
        title: title.trim(),
        body: body.trim(),
        url: url.trim() || "/",
      });
      setMessage(`அறிவிப்பு ${result.recipients || 0} பயனர்களுக்கு வெளியிடப்பட்டது; ${result.sentDevices || 0} சாதனங்களுக்கு push அனுப்பப்பட்டது.`);
      setTitle("");
      setBody("");
      setUrl("/");
    } catch (reason) {
      console.error("Could not publish admin announcement:", reason);
      setError(reason instanceof Error ? reason.message : "அறிவிப்பை அனுப்ப முடியவில்லை.");
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-2xl border border-[#E2DDD5] bg-white p-5 sm:p-6">
      <div>
        <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#3B0B12]">
          <Megaphone className="h-5 w-5 text-amber-600" />
          நிர்வாக அறிவிப்பு
        </h3>
        <p className="mt-1 text-xs text-stone-600">பயனர்களின் அறிவிப்பு மையத்திலும் இயக்கப்பட்ட சாதனங்களிலும் அறிவிப்பு தோன்றும்.</p>
      </div>
      {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{message}</p>}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
      <label className="block space-y-1 text-xs font-semibold text-stone-700">
        தலைப்பு
        <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
      </label>
      <label className="block space-y-1 text-xs font-semibold text-stone-700">
        செய்தி
        <textarea required maxLength={1000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
      </label>
      <label className="block space-y-1 text-xs font-semibold text-stone-700">
        செயலி இணைப்பு (விருப்பம்)
        <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="/" className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
      </label>
      <button type="submit" disabled={sending} className="min-h-11 rounded-xl bg-[#3B0B12] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
        {sending ? "அனுப்பப்படுகிறது..." : "அனைவருக்கும் அனுப்பு"}
      </button>
    </form>
  );
}
