import { useEffect } from "react";
import { useStudioStore } from "@/store";
import { historyShortcut, isTextEntry } from "./ui";

export function useHistoryShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = historyShortcut(event);
      if (!action) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        isTextEntry(target.tagName, target.getAttribute("type") ?? undefined, target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      useStudioStore.getState()[action]();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
