"use client";

import dynamic from "next/dynamic";

// The editor is client-only: it needs WebGL, canvas and window.
const Studio = dynamic(() => import("./Studio").then((m) => m.Studio), {
  ssr: false,
  loading: () => (
    <div className="grid h-dvh place-items-center bg-ivory text-sm text-ink-soft" role="status">
      Opening the studio…
    </div>
  ),
});

export function StudioLoader() {
  return <Studio />;
}
