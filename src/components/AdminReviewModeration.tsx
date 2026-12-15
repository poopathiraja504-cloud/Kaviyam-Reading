import { useEffect, useState } from "react";
import { getPendingReviews, moderateReview, type ContentReview } from "../services/reviewService";

export default function AdminReviewModeration() {
  const [reviews, setReviews] = useState<ContentReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getPendingReviews()
      .then((items) => {
        if (active) setReviews(items);
      })
      .catch((reason) => {
        console.error("Could not load pending reviews:", reason);
        if (active) setError("Pending reviews could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateReview = async (reviewId: string, status: "approved" | "rejected") => {
    setUpdatingId(reviewId);
    setError(null);
    try {
      await moderateReview(reviewId, status);
      setReviews((items) => items.filter((item) => item.id !== reviewId));
    } catch (reason) {
      console.error("Could not moderate review:", reason);
      setError("The review status could not be updated.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Community</p>
        <h2 className="mt-1 text-2xl font-bold text-white">Review moderation</h2>
      </header>

      {loading && <p className="text-sm text-slate-400" role="status">Loading pending reviews…</p>}
      {error && <p className="rounded-xl border border-red-400/20 bg-red-950/30 p-3 text-sm text-red-200" role="alert">{error}</p>}
      {!loading && reviews.length === 0 && !error && (
        <p className="rounded-xl border border-white/10 bg-slate-950/40 p-4 text-sm text-slate-400">No reviews are waiting for moderation.</p>
      )}

      <div className="space-y-3">
        {reviews.map((review) => (
          <article key={review.id} className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-white">{review.userName}</h3>
                <p className="text-xs text-slate-500">{review.contentType} · {review.contentId}</p>
              </div>
              <span className="text-sm text-amber-300">{"★".repeat(review.rating)}</span>
            </div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">{review.comment}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={updatingId === review.id}
                onClick={() => void updateReview(review.id, "approved")}
                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                Approve
              </button>
              <button
                type="button"
                disabled={updatingId === review.id}
                onClick={() => void updateReview(review.id, "rejected")}
                className="rounded-lg border border-red-400/30 px-3 py-2 text-xs font-semibold text-red-200 disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
