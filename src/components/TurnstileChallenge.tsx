import { useState } from "react";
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
  const [widgetError, setWidgetError] = useState(false);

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
    <div className="max-w-full overflow-x-auto" aria-label={lang === "ta" ? "பாதுகாப்பு சரிபார்ப்பு" : "Security verification"}>
      <Turnstile
        key={`${action}-${resetKey}`}
        siteKey={siteKey}
        options={{ action, theme: "light", size: "flexible" }}
        onSuccess={(token) => {
          setWidgetError(false);
          onToken(token);
        }}
        onExpire={() => {
          setWidgetError(true);
          onToken(null);
        }}
        onError={() => {
          setWidgetError(true);
          onToken(null);
        }}
        onUnsupported={() => {
          setWidgetError(true);
          onToken(null);
        }}
      />
      {widgetError && (
        <p className="mt-2 text-xs text-red-700" role="alert">
          {lang === "ta"
            ? "பாதுகாப்புச் சரிபார்ப்பு கிடைக்கவில்லை. பக்கத்தை மீண்டும் ஏற்றி முயற்சிக்கவும்."
            : "Security verification is unavailable. Reload the page and try again."}
        </p>
      )}
    </div>
  );
}
