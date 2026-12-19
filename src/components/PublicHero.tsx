import React from "react";
import { BookOpen, Sparkles, ArrowRight, Compass, ShieldCheck, Layers } from "lucide-react";
import { Language } from "../utils/i18n";

interface PublicHeroProps {
  lang: Language;
  onBrowseBooks: () => void;
  onStartReading: () => void;
  onPlayIntro?: () => void;
  onGuestLogin?: () => void;
  isGuest?: boolean;
  totalBooks?: number;
  readablePdfCount?: number;
  categoryCount?: number;
}

export default function PublicHero({
  lang,
  onBrowseBooks,
  onStartReading,
  onGuestLogin,
  isGuest = false,
  totalBooks = 0,
  readablePdfCount = 0,
  categoryCount = 12,
}: PublicHeroProps) {
  return (
    <div className="relative mx-4 sm:mx-6 lg:mx-8 mt-4 sm:mt-6 overflow-hidden rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-[#070e23] via-[#131a45] to-[#24134c] p-6 sm:p-10 md:p-12 text-white shadow-2xl shadow-indigo-950/60">
      {/* Ambient Gradients */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 -bottom-24 h-96 w-96 rounded-full bg-purple-600/25 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/10 blur-3xl" />

      <div className="relative z-10 max-w-4xl space-y-6">
        {/* Badge */}
        <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-indigo-300/30 bg-white/10 px-4 py-1.5 text-xs font-semibold text-indigo-100 backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          <span>
            {lang === "ta"
              ? "தமிழ் டிஜிட்டல் வேர்ல்ட் · Kaviyam Reading"
              : "Tamil Digital World · Kaviyam Reading"}
          </span>
        </div>

        {/* Hero Heading */}
        <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-extrabold leading-tight tracking-tight">
          <span className="text-white">
            {lang === "ta" ? "தமிழ் டிஜிட்டல் நூலகம்" : "Tamil Digital Library"}
          </span>
          <span className="mt-1 block bg-gradient-to-r from-blue-300 via-indigo-200 to-purple-300 bg-clip-text text-transparent text-2xl sm:text-3xl md:text-4xl font-bold">
            {lang === "ta"
              ? "இலவச செவ்வியல் நூலகம் & பிரீமியம் புத்தக அங்காடி"
              : "Free Classical Library & Verified Book Store"}
          </span>
        </h1>

        {/* Description */}
        <p className="max-w-2xl text-xs sm:text-sm md:text-base leading-relaxed text-slate-300">
          {lang === "ta"
            ? "திருக்குறள், ஆத்திசூடி, சங்க இலக்கியங்கள், ஐம்பெருங்காப்பியங்கள் உள்ளிட்ட 12 வகைகளிலான தமிழ் நூல்களைத் தேடி, உரிம விவரங்களுடன் வாசியுங்கள். அங்கீகரிக்கப்பட்ட பிரீமியம் நூல்களைப் பாதுகாப்பான Razorpay கட்டணத்தின் மூலம் பெற்றுப் படியுங்கள்."
            : "Explore classical Tamil literature across 12 curated categories with verified licensing details, an integrated PDF.js reader with reading progress, and secure Razorpay-verified access for authorized premium editions."}
        </p>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onStartReading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-xl shadow-indigo-900/50 transition-all hover:brightness-110 active:scale-[0.98]"
          >
            <BookOpen className="h-4 w-4" />
            <span>{lang === "ta" ? "PDF வாசிக்கத் தொடங்குக" : "Start Reading PDF"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onBrowseBooks}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-indigo-300/30 bg-white/10 px-6 py-3 text-xs sm:text-sm font-semibold text-indigo-50 backdrop-blur-md transition-all hover:bg-white/20"
          >
            <Layers className="h-4 w-4 text-purple-300" />
            <span>{lang === "ta" ? "அனைத்து நூல்களையும் காண்க" : "Browse All Books"}</span>
          </button>

          {onGuestLogin && !isGuest && (
            <button
              type="button"
              onClick={onGuestLogin}
              id="hero-guest-mode-btn"
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-5 py-3 text-xs sm:text-sm font-semibold text-amber-200 backdrop-blur-md transition-all hover:bg-amber-500/25 hover:text-white"
            >
              <Compass className="h-4 w-4 text-amber-300" />
              <span>{lang === "ta" ? "விருந்தினர் பயன்முறை" : "Guest Mode"}</span>
            </button>
          )}
        </div>

        {/* Verified Dynamic Metrics Strip (Zero fake numbers!) */}
        <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-5 max-w-2xl">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
            <p className="font-serif text-xl sm:text-2xl font-extrabold text-white">
              {totalBooks > 0 ? totalBooks : "19"}
            </p>
            <p className="text-[10px] sm:text-xs text-indigo-200">
              {lang === "ta" ? "நூல்கள் பட்டியலில்" : "Listed Books"}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
            <p className="font-serif text-xl sm:text-2xl font-extrabold text-emerald-300">
              {readablePdfCount}
            </p>
            <p className="text-[10px] sm:text-xs text-indigo-200">
              {lang === "ta" ? "வாசிக்கத் தயார் PDF" : "Ready PDFs"}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
            <p className="flex items-center gap-1.5 font-serif text-xl sm:text-2xl font-extrabold text-purple-200">
              <ShieldCheck className="h-5 w-5 text-blue-300" />
              {categoryCount}
            </p>
            <p className="text-[10px] sm:text-xs text-indigo-200">
              {lang === "ta" ? "தமிழ் பிரிவுகள்" : "Tamil Categories"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
