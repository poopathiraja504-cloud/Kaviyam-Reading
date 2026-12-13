import { useCallback, useEffect, useMemo, useState } from "react";
import { collection, getCountFromServer } from "firebase/firestore";
import { Search, UserRound, X } from "lucide-react";
import { db } from "../config/firebase";
import { getAdminUsersPage, type AdminUserRecord } from "../services/adminService";

const PAGE_SIZE = 25;

function formatRegistrationDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export default function AdminUsersManager() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageTokens, setPageTokens] = useState<Array<string | undefined>>([undefined]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminUserRecord | null>(null);
  const [activityCount, setActivityCount] = useState<number | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(async (pageToken?: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await getAdminUsersPage(pageToken, PAGE_SIZE);
      setUsers(result.users || []);
      setNextPageToken(result.nextPageToken || null);
    } catch (reason) {
      console.error("Could not load Firebase user accounts:", reason);
      setError(reason instanceof Error ? reason.message : "Could not load Firebase user accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadPage(); }, [loadPage]);

  useEffect(() => {
    if (!selected) {
      setActivityCount(null);
      setActivityError(null);
      return;
    }
    let active = true;
    getCountFromServer(collection(db, "readingProgress", selected.uid, "books"))
      .then((result) => {
        if (active) setActivityCount(result.data().count);
      })
      .catch((reason: unknown) => {
        console.error(`Could not load reading activity for ${selected.uid}:`, reason);
        if (active) setActivityError("Reading activity could not be loaded.");
      });
    return () => { active = false; };
  }, [selected]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return users;
    return users.filter((user) =>
      user.displayName.toLocaleLowerCase().includes(term)
      || user.email.toLocaleLowerCase().includes(term)
      || user.uid.toLocaleLowerCase().includes(term),
    );
  }, [search, users]);

  const goNext = () => {
    if (!nextPageToken) return;
    const nextTokens = [...pageTokens, nextPageToken];
    setPageTokens(nextTokens);
    void loadPage(nextPageToken);
  };

  const goPrevious = () => {
    if (pageTokens.length < 2) return;
    const previousTokens = pageTokens.slice(0, -1);
    setPageTokens(previousTokens);
    void loadPage(previousTokens[previousTokens.length - 1]);
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Firebase Authentication</p>
          <h1 className="mt-1 text-2xl font-bold text-white">User management</h1>
          <p className="mt-1 text-xs text-slate-400">Read-only account view. Admin claims and passwords are never editable here.</p>
        </div>
        <label className="relative min-w-[min(100%,20rem)]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search this page by name, email or UID" className="w-full rounded-xl border border-white/10 bg-slate-900 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-violet-400" />
        </label>
      </header>

      {error && <p className="rounded-xl border border-red-400/20 bg-red-950/30 p-3 text-sm text-red-200" role="alert">{error}</p>}

      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/80">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-white/10 bg-slate-950/60 text-xs uppercase tracking-wide text-slate-400">
            <tr><th className="p-3">Account</th><th className="p-3">Email status</th><th className="p-3">Account status</th><th className="p-3">Registered</th><th className="p-3"></th></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading ? (
              <tr><td colSpan={5} className="p-8 text-center text-slate-400" role="status">Loading accounts…</td></tr>
            ) : filteredUsers.length ? filteredUsers.map((user) => (
              <tr key={user.uid} className="text-slate-200">
                <td className="p-3"><span className="block font-semibold">{user.displayName || "Reader"}</span><span className="text-xs text-slate-500">{user.email || user.uid}</span></td>
                <td className="p-3"><span className={user.emailVerified ? "text-emerald-300" : "text-amber-300"}>{user.emailVerified ? "Verified" : "Unverified"}</span></td>
                <td className="p-3"><span className={user.disabled ? "text-red-300" : "text-emerald-300"}>{user.disabled ? "Disabled" : "Enabled"}</span></td>
                <td className="p-3 text-xs text-slate-400">{formatRegistrationDate(user.creationTime)}</td>
                <td className="p-3 text-right"><button type="button" onClick={() => setSelected(user)} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5">View profile</button></td>
              </tr>
            )) : (
              <tr><td colSpan={5} className="p-8 text-center text-slate-500">{users.length ? "No accounts match this page search." : "No Firebase Authentication accounts were returned."}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <footer className="flex items-center justify-between gap-3 text-xs text-slate-400">
        <span>Page {pageTokens.length} · {filteredUsers.length} matching accounts</span>
        <div className="flex gap-2">
          <button type="button" disabled={loading || pageTokens.length <= 1} onClick={goPrevious} className="rounded-lg border border-white/10 px-3 py-2 font-semibold text-slate-200 disabled:opacity-40">Previous</button>
          <button type="button" disabled={loading || !nextPageToken} onClick={goNext} className="rounded-lg border border-white/10 px-3 py-2 font-semibold text-slate-200 disabled:opacity-40">Next</button>
        </div>
      </footer>

      {selected && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section className="w-full max-w-lg rounded-2xl border border-white/10 bg-slate-950 p-5 text-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="admin-user-detail-title">
            <header className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-500/15 text-violet-200"><UserRound className="h-5 w-5" /></span>
                <div><h2 id="admin-user-detail-title" className="font-bold">{selected.displayName || "Reader profile"}</h2><p className="text-xs text-slate-400">{selected.email}</p></div>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close user profile" className="rounded-lg p-2 text-slate-400 hover:bg-white/5"><X className="h-4 w-4" /></button>
            </header>
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <Detail label="Firebase UID" value={selected.uid} />
              <Detail label="Registered" value={formatRegistrationDate(selected.creationTime)} />
              <Detail label="Email verification" value={selected.emailVerified ? "Verified" : "Not verified"} />
              <Detail label="Account status" value={selected.disabled ? "Disabled in Firebase Auth" : "Enabled in Firebase Auth"} />
              <Detail label="Preferred language" value={String(selected.profile?.preferredLanguage || "Tamil")} />
              <Detail label="Preferred theme" value={String(selected.profile?.preferredTheme || "Light")} />
              <div className="rounded-xl bg-slate-900 p-3 sm:col-span-2">
                <dt className="text-xs text-slate-500">Reading progress records</dt>
                <dd className="mt-1 text-slate-200">{activityError || (activityCount === null ? "Loading…" : activityCount.toLocaleString())}</dd>
              </div>
              {selected.profile?.bio && <div className="rounded-xl bg-slate-900 p-3 sm:col-span-2"><dt className="text-xs text-slate-500">Profile bio</dt><dd className="mt-1 whitespace-pre-wrap text-slate-200">{String(selected.profile.bio)}</dd></div>}
            </dl>
            <p className="mt-4 text-xs text-slate-500">Account state is read from Firebase Authentication. This panel does not change account roles or custom claims.</p>
          </section>
        </div>
      )}
    </section>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-900 p-3"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 break-all text-slate-200">{value}</dd></div>;
}
