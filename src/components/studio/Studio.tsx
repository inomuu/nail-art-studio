"use client";

import { useLayoutEffect } from "react";
import { useStudioStore } from "@/store";
import { CanvasControls } from "./CanvasControls";
import { ToolPanel } from "./panel/ToolPanel";
import { StageViewport } from "./scene/StageViewport";
import { TopToolbar } from "./TopToolbar";
import { BACKGROUNDS, isPhoneViewport } from "./ui";
import { useHistoryShortcuts } from "./useHistoryShortcuts";

export function Studio() {
  const background = useStudioStore((s) => s.background);
  const lighting = useStudioStore((s) => s.lighting);
  useHistoryShortcuts();

  // Phones start on one enlarged nail. Decided once: turning the device keeps the user's choice.
  useLayoutEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (isPhoneViewport(window.innerWidth, window.innerHeight, coarse)) useStudioStore.getState().setMode("single");
  }, []);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ivory">
      <TopToolbar />
      <main
        className="relative min-h-0 flex-1"
        data-background={background}
        data-lighting={lighting}
        style={{ background: BACKGROUNDS[background].css }}
      >
        <StageViewport />
        <CanvasControls />
      </main>
      <ToolPanel />
    </div>
  );
}
