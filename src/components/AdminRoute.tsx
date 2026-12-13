import type { ReactNode } from "react";
import { useAuth } from "../hooks/useAuth";

export default function AdminRoute({ children }: { children: ReactNode }) {
  const { firebaseUser, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-slate-700 bg-slate-950 p-8 text-center text-slate-100" role="status">
        Verifying administrator access...
      </section>
    );
  }

  if (!firebaseUser || !isAdmin) {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-red-300/20 bg-slate-950 p-8 text-center text-slate-100" role="alert">
        <h1 className="text-xl font-bold text-red-300">Access Denied</h1>
        <p className="mt-3 text-sm">Access Denied – Administrator Permission Required.</p>
        <a href="/home" className="mt-5 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
          Return to home
        </a>
      </section>
    );
  }

  return children;
}
