import { useEffect, useState } from "react";
import { Turnstile } from "@marsidev/react-turnstile";
import type { TurnstileAction } from "../services/turnstileService";

interface TurnstileChallengeProps {
  action: TurnstileAction;
  resetKey: number;
  onToken: (token: string | null) => void;
  lang?: "ta" | "en";
}

export default function TurnstileChallenge({ action, resetKey, onToken, lang = "ta" }: TurnstileChallengeProps) {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const [widgetKey, setWidgetKey] = useState(0);
  const [widgetReady, setWidgetReady] = useState(false);
  const [widgetError, setWidgetError] = useState<"failed" | "expired" | "network" | null>(null);

  useEffect(() => {
    setWidgetReady(false);
    setWidgetError(null);
  }, [resetKey, action]);

  if (!siteKey) {
    return (
      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
        {lang === "ta"
          ? "Turnstile அமைக்கப்படவில்லை. நிர்வாகியைத் தொடர்புகொள்ளவும்."
          : "Turnstile is not configured. Please contact the site administrator."}
      </p>
    );
  }

  return (
    <div className="max-w-full" aria-label={lang === "ta" ? "பாதுகாப்பு சரிபார்ப்பு" : "Security verification"}>
      {!widgetReady && !widgetError && (
        <p className="mb-2 text-xs text-stone-600" role="status" aria-live="polite">
          {lang === "ta" ? "பாதுகாப்புச் சரிபார்ப்பு ஏற்றப்படுகிறது..." : "Loading security verification..."}
        </p>
      )}
      <Turnstile
        key={`${action}-${resetKey}-${widgetKey}`}
        siteKey={siteKey}
        options={{
          action,
          theme: "light",
          size: "flexible",
          retry: "never",
          refreshExpired: "manual",
          refreshTimeout: "manual",
        }}
        scriptOptions={{
          id: "cf-turnstile-script",
          async: true,
          defer: true,
          onError: () => {
            setWidgetReady(false);
            setWidgetError("network");
            onToken(null);
          },
        }}
        onLoadScript={() => setWidgetReady(true)}
        onWidgetLoad={() => setWidgetReady(true)}
        onSuccess={(token) => {
          setWidgetError(null);
          setWidgetReady(true);
          onToken(token);
        }}
        onExpire={() => {
          setWidgetError("expired");
          onToken(null);
        }}
        onError={(errorCode) => {
          console.error("Turnstile widget error:", errorCode);
          setWidgetError("failed");
          setWidgetReady(false);
          onToken(null);
        }}
        onUnsupported={() => {
          setWidgetError("failed");
          setWidgetReady(false);
          onToken(null);
        }}
      />
      {widgetError && (
        <div className="mt-2 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-xs text-red-700">
            {widgetError === "expired"
              ? (lang === "ta" ? "சரிபார்ப்பு காலாவதியானது. மீண்டும் முயற்சிக்கவும்." : "Verification expired. Please retry.")
              : widgetError === "network"
                ? (lang === "ta" ? "இணையப் பிழை. இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்." : "Network error. Check your connection and retry.")
                : (lang === "ta" ? "சரிபார்ப்பு தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்." : "Verification failed. Please try again.")}
          </p>
          <button
            type="button"
            onClick={() => {
              onToken(null);
              setWidgetReady(false);
              setWidgetError(null);
              setWidgetKey((key) => key + 1);
            }}
            className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50"
          >
            {lang === "ta" ? "மீண்டும் முயற்சி" : "Retry"}
          </button>
        </div>
      )}
    </div>
  );
}
