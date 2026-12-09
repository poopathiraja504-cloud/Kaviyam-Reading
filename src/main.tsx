import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import RootErrorBoundary from "./components/RootErrorBoundary";
import { hasFirebaseConfig, missingFirebaseVars } from "./config/firebaseEnv";
import "./index.css";

const AppRoot = lazy(() => import("./components/AppRoot"));

function StartupFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#3B0B12] px-5 text-amber-50">
      <p role="status" className="text-sm">காவியம் வாசிப்பு ஏற்றப்படுகிறது...</p>
    </main>
  );
}

function FirebaseConfigurationFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#3B0B12] px-5 text-amber-50">
      <section className="max-w-xl rounded-2xl border border-amber-200/20 bg-white/10 p-8 shadow-2xl">
        <h1 className="font-serif text-2xl font-bold">Firebase அமைப்பு தேவை</h1>
        <p className="mt-3 text-sm leading-6 text-amber-100/80">
          இந்த deployment-இன் build சூழலில் தேவையான Firebase மாறிகள் இல்லை. Netlify-இல் அவற்றைச் சேர்த்து மீண்டும் deploy செய்யவும்.
        </p>
        <ul className="mt-4 list-inside list-disc space-y-1 text-xs text-amber-100/70">
          {missingFirebaseVars.map((name) => <li key={name}>{name}</li>)}
        </ul>
      </section>
    </main>
  );
}

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Required #root element was not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <RootErrorBoundary>
      {hasFirebaseConfig ? (
        <Suspense fallback={<StartupFallback />}>
          <AppRoot />
        </Suspense>
      ) : (
        <FirebaseConfigurationFallback />
      )}
    </RootErrorBoundary>
  </StrictMode>,
);
