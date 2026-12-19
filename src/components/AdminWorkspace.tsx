import { useEffect, useState, type ReactNode } from "react";
import { getIdTokenResult } from "firebase/auth";
import { Activity, Bell, BookOpen, ChevronLeft, FileText, LayoutDashboard, Settings2, ShieldCheck, Users } from "lucide-react";
import { auth } from "../config/firebase";
import AdminChapterManager from "./AdminChapterManager";
import AdminContentManager from "./AdminContentManager";
import AdminDashboard from "./AdminDashboard";
import AdminNotifications from "./AdminNotifications";
import AdminReviewModeration from "./AdminReviewModeration";
import AdminUsersManager from "./AdminUsersManager";
import AdminTamilVideos from "./AdminTamilVideos";
import type { FirestoreBook } from "../types/firestore";

type AdminPage = "dashboard" | "books" | "novels" | "chapters" | "users" | "notifications" | "reviews" | "settings" | "tools" | "videos" | "shorts";

const NAV_ITEMS: Array<{ id: AdminPage; title: string; href: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", title: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { id: "books", title: "Books", href: "/admin/books", icon: BookOpen },
  { id: "novels", title: "Novels", href: "/admin/novels", icon: FileText },
  { id: "chapters", title: "Chapters", href: "/admin/chapters", icon: Activity },
  { id: "users", title: "Users", href: "/admin/users", icon: Users },
  { id: "notifications", title: "Notifications", href: "/admin/notifications", icon: Bell },
  { id: "videos", title: "Tamil Videos", href: "/admin/videos", icon: Activity },
  { id: "shorts", title: "Tamil Shorts", href: "/admin/shorts", icon: Activity },
  { id: "reviews", title: "Reviews", href: "/admin/reviews", icon: ShieldCheck },
  { id: "settings", title: "Settings", href: "/admin/settings", icon: Settings2 },
  { id: "tools", title: "Legacy tools", href: "/admin/tools", icon: ChevronLeft },
];

function getPage(pathname: string): AdminPage {
  const page = pathname.toLowerCase().split("/")[2] as AdminPage | undefined;
  return NAV_ITEMS.some((item) => item.id === page) ? page! : "dashboard";
}

export default function AdminWorkspace({
  uid,
  onBookSaved,
  onBookDeleted,
  legacyTools,
}: {
  uid: string;
  onBookSaved: (book: FirestoreBook) => void | Promise<void>;
  onBookDeleted: (bookId: string) => void;
  legacyTools: ReactNode;
}) {
  const [page, setPage] = useState<AdminPage>(() => getPage(window.location.pathname));

  useEffect(() => {
    if (window.location.pathname.replace(/\/+$/, "") === "/admin") {
      window.history.replaceState({}, "", "/admin/dashboard");
      setPage("dashboard");
    }
  }, []);

  let content: ReactNode;
  switch (page) {
    case "books":
      content = <AdminContentManager contentType="book" uid={uid} onSaved={onBookSaved} onDeleted={onBookDeleted} />;
      break;
    case "novels":
      content = <AdminContentManager contentType="novel" uid={uid} onSaved={onBookSaved} onDeleted={onBookDeleted} />;
      break;
    case "chapters":
      content = <AdminChapterManager uid={uid} />;
      break;
    case "users":
      content = <AdminUsersManager />;
      break;
    case "notifications":
      content = <AdminNotifications />;
      break;
    case "videos":
      content = <AdminTamilVideos collectionName="tamil_videos" />;
      break;
    case "shorts":
      content = <AdminTamilVideos collectionName="tamil_shorts" />;
      break;
    case "reviews":
      content = <AdminReviewModeration />;
      break;
    case "settings":
      content = <AdminSettings />;
      break;
    case "tools":
      content = legacyTools;
      break;
    default:
      content = <AdminDashboard />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-white/10 bg-slate-950/90 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.24em] text-violet-300">Kaviyam Reading</p><h1 className="mt-1 text-lg font-bold text-white">Administration</h1></div>
          <a href="/home" className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5">Return to library</a>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1440px] gap-5 p-4 sm:p-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Admin navigation" className="flex gap-2 overflow-x-auto lg:block lg:space-y-1">
          {NAV_ITEMS.map(({ id, title, href, icon: Icon }) => (
            <a key={id} href={href} aria-current={page === id ? "page" : undefined} className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors lg:w-full ${page === id ? "bg-violet-500/15 text-violet-200 ring-1 ring-violet-300/20" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}>
              <Icon className="h-4 w-4" />{title}
            </a>
          ))}
        </nav>
        <main className="min-w-0 rounded-2xl border border-white/10 bg-slate-900/40 p-4 sm:p-6">
          {content}
        </main>
      </div>
    </div>
  );
}

function AdminSettings() {
  const [claimState, setClaimState] = useState<"loading" | "verified" | "missing" | "error">("loading");

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setClaimState("missing");
      return;
    }
    getIdTokenResult(user, true)
      .then((result) => setClaimState(result.claims.admin === true ? "verified" : "missing"))
      .catch((error) => {
        console.error("Could not verify the administrator claim in settings:", error);
        setClaimState("error");
      });
  }, []);

  const claimMessage = {
    loading: "Verifying the refreshed ID token…",
    verified: "The current ID token contains the admin custom claim.",
    missing: "The admin custom claim is not available on the current session.",
    error: "Could not verify the ID token. Sign out and sign in again.",
  }[claimState];

  return (
    <section className="max-w-3xl space-y-5">
      <header><p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Security</p><h2 className="mt-1 text-2xl font-bold text-white">Administrator settings</h2></header>
      <article className="rounded-xl border border-white/10 bg-slate-950/70 p-4">
        <h3 className="font-semibold text-white">Custom-claim authorization</h3>
        <p className={`mt-2 text-sm ${claimState === "verified" ? "text-emerald-300" : claimState === "loading" ? "text-slate-400" : "text-amber-200"}`} role={claimState === "error" || claimState === "missing" ? "alert" : "status"}>{claimMessage}</p>
        <p className="mt-3 text-xs leading-5 text-slate-500">Administrator access is granted only by Firebase Authentication custom claims. This page cannot change roles or claims. Provisioning is performed in the trusted backend using the secured script documented in docs/ADMIN_AUTH.md.</p>
      </article>
    </section>
  );
}
