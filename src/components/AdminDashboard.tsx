import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Bell,
  BookOpen,
  BookText,
  FileStack,
  MessageSquareText,
  RefreshCw,
  Users,
} from "lucide-react";
import { getAdminDashboardData, type AdminDashboardData } from "../services/adminService";

function displayDate(value: unknown) {
  if (!value) return "—";
  const date = value && typeof value === "object" && "toDate" in value
    ? (value as { toDate: () => Date }).toDate()
    : new Date(String(value));
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: typeof Users }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 shadow-lg shadow-black/10">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-400">{label}</p>
        <Icon className="h-4 w-4 text-violet-300" aria-hidden="true" />
      </div>
      <p className="mt-3 text-2xl font-bold text-white">{value.toLocaleString()}</p>
    </article>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getAdminDashboardData());
    } catch (reason) {
      console.error("Could not load the live admin dashboard:", reason);
      setError("Dashboard data could not be loaded. Confirm the admin claim, Firestore indexes, and rules.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  if (loading && !data) {
    return <p className="rounded-2xl border border-white/10 bg-slate-900 p-6 text-sm text-slate-300" role="status">Loading live Firebase statistics…</p>;
  }

  if (error && !data) {
    return (
      <section className="space-y-4 rounded-2xl border border-red-400/20 bg-red-950/30 p-5" role="alert">
        <p className="text-sm text-red-200">{error}</p>
        <button type="button" onClick={() => void refresh()} className="rounded-lg bg-red-500/20 px-4 py-2 text-sm font-semibold text-red-100 hover:bg-red-500/30">Retry</button>
      </section>
    );
  }

  if (!data) return null;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Live Firebase data</p>
          <h1 className="mt-1 text-2xl font-bold text-white">Dashboard</h1>
        </div>
        <button type="button" disabled={loading} onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>
      {error && <p className="rounded-xl border border-amber-400/20 bg-amber-950/20 p-3 text-sm text-amber-200" role="status">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered user profiles" value={data.totalUsers} icon={Users} />
        <StatCard label="Books" value={data.totalBooks} icon={BookOpen} />
        <StatCard label="Novels" value={data.totalNovels} icon={BookText} />
        <StatCard label="Chapters" value={data.totalChapters} icon={FileStack} />
        <StatCard label="Poems" value={data.totalPoems} icon={BookText} />
        <StatCard label="Reviews" value={data.totalReviews} icon={MessageSquareText} />
        <StatCard label="Published content" value={data.publishedContent} icon={Activity} />
        <StatCard label="Draft content" value={data.draftContent} icon={FileStack} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <article className="rounded-2xl border border-white/10 bg-slate-900/80 p-5">
          <h2 className="flex items-center gap-2 font-semibold text-white"><Users className="h-4 w-4 text-violet-300" /> Recent registrations</h2>
          {data.recentUsers.length ? (
            <ul className="mt-4 divide-y divide-white/5">
              {data.recentUsers.map((user) => (
                <li key={user.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                  <span className="text-slate-200">{user.displayName || user.email || user.id}</span>
                  <time className="text-xs text-slate-500">{displayDate(user.createdAt)}</time>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-slate-500">No user profiles yet.</p>}
        </article>
        <article className="rounded-2xl border border-white/10 bg-slate-900/80 p-5">
          <h2 className="flex items-center gap-2 font-semibold text-white"><Bell className="h-4 w-4 text-violet-300" /> Notifications</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-800 p-4"><p className="text-xs text-slate-400">History entries</p><p className="mt-2 text-2xl font-bold text-white">{data.notifications.toLocaleString()}</p></div>
            <div className="rounded-xl bg-slate-800 p-4"><p className="text-xs text-slate-400">Unread entries</p><p className="mt-2 text-2xl font-bold text-white">{data.unreadNotifications.toLocaleString()}</p></div>
          </div>
        </article>
        <RecentContent title="Recently uploaded books" items={data.recentBooks} />
        <RecentContent title="Recently added novels" items={data.recentNovels} />
        <article className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 xl:col-span-2">
          <h2 className="font-semibold text-white">Recent reviews</h2>
          {data.recentReviews.length ? (
            <ul className="mt-4 divide-y divide-white/5">
              {data.recentReviews.map((review) => (
                <li key={review.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span className="text-slate-200">{String(review.userName || "Reader")} · {String(review.contentType || "content")}</span>
                  <span className="text-amber-300">{"★".repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)))} <span className="text-xs text-slate-500">{String(review.moderationStatus || "unknown")}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-slate-500">No reviews have been submitted.</p>}
        </article>
      </div>
    </section>
  );
}

function RecentContent({ title, items }: { title: string; items: AdminDashboardData["recentBooks"] }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-slate-900/80 p-5">
      <h2 className="font-semibold text-white">{title}</h2>
      {items.length ? (
        <ul className="mt-4 divide-y divide-white/5">
          {items.map((book) => (
            <li key={book.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <span className="text-slate-200">{book.titleTamil}</span>
              <span className="text-xs text-slate-500">{book.published ? "Published" : "Draft"} · {displayDate(book.createdAt)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-sm text-slate-500">Nothing has been added yet.</p>}
    </article>
  );
}
