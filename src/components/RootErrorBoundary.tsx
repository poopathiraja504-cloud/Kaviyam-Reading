import React, { Component } from "react";

interface RootErrorBoundaryState {
  error: Error | null;
}

export default class RootErrorBoundary extends Component<React.PropsWithChildren, RootErrorBoundaryState> {
  state: RootErrorBoundaryState = { error: null };

  private readonly handleWindowError = (event: ErrorEvent) => {
    console.error("Unhandled browser runtime error:", event.error || event.message);
  };

  private readonly handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    console.error("Unhandled promise rejection:", event.reason);
  };

  static getDerivedStateFromError(error: Error): RootErrorBoundaryState {
    return { error };
  }

  componentDidMount() {
    window.addEventListener("error", this.handleWindowError);
    window.addEventListener("unhandledrejection", this.handleUnhandledRejection);
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Application render failed:", error, info.componentStack);
  }

  componentWillUnmount() {
    window.removeEventListener("error", this.handleWindowError);
    window.removeEventListener("unhandledrejection", this.handleUnhandledRejection);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#3B0B12] px-5 text-amber-50">
          <section className="max-w-lg rounded-2xl border border-amber-200/20 bg-white/10 p-8 text-center shadow-2xl">
            <h1 className="font-serif text-2xl font-bold">காவியம் வாசிப்பு</h1>
            <p className="mt-4 text-sm leading-6 text-amber-100/80">
              பக்கத்தை ஏற்றும்போது சிக்கல் ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-xl bg-amber-300 px-5 py-3 text-sm font-bold text-[#3B0B12]"
            >
              மீண்டும் முயற்சி
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
