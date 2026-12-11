"use client";

import { Component, type ReactNode } from "react";

export type StageFailure = "unavailable" | "lost";

const FAILURE_TEXT: Record<StageFailure, { title: string; body: string }> = {
  unavailable: {
    title: "The 3D view could not start",
    body: "The studio draws your nails with 3D graphics (WebGL 2), and this browser could not start them. Please try an up-to-date Chrome, Edge, Safari or Firefox, check that hardware acceleration is turned on, or close a few other tabs, then reload.",
  },
  lost: {
    title: "The 3D view stopped",
    body: "The connection to your graphics hardware was interrupted and did not come back. Closing other heavy tabs or apps can help. Reload the page to start the studio again.",
  },
};

export function StageLoading({ message }: { message: string }) {
  return (
    <div
      data-testid="stage-loading"
      role="status"
      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-ink-soft"
    >
      <span
        aria-hidden="true"
        className="size-8 animate-spin rounded-full border-2 border-sand border-t-sky motion-reduce:animate-none"
      />
      <span>{message}</span>
    </div>
  );
}

export function StageError({ failure }: { failure: StageFailure }) {
  const { title, body } = FAILURE_TEXT[failure];
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-auto p-4">
      <div
        data-testid="stage-error"
        role="alert"
        className="m-auto w-full max-w-sm rounded-2xl border border-sand bg-cream p-6 text-center text-ink shadow-soft"
      >
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed">{body}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 min-h-11 rounded-full bg-sky px-6 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-deep"
        >
          Reload
        </button>
      </div>
    </div>
  );
}

/** Catches a renderer that fails to start, or a scene that throws; the parent shows the error card. */
export class StageErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
