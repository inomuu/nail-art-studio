import { normalizeHex } from "@/lib/paint/brushes";

export const FAVORITES_KEY = "nail-art-studio:favorite-colors";

/** The saved favourites, or none when storage is missing, blocked or holds something else. */
export function loadFavorites(storage: Pick<Storage, "getItem"> | undefined = browserStorage()): string[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(FAVORITES_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const colors = parsed.flatMap((item) => (typeof item === "string" ? (normalizeHex(item) ?? []) : []));
    return [...new Set(colors)];
  } catch {
    return [];
  }
}

/** Best effort: a full or blocked storage must never break painting. */
export function saveFavorites(colors: readonly string[], storage: Pick<Storage, "setItem"> | undefined = browserStorage()): void {
  try {
    storage?.setItem(FAVORITES_KEY, JSON.stringify(colors));
  } catch {
    // Nothing to do: the favourites live on in memory for this visit.
  }
}

function browserStorage(): Storage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
