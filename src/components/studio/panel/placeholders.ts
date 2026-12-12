import type { TabId } from "@/store/types";

/** The tabs a later slice builds, with what each will hold, as listed in the brief. */
export type PlaceholderTabId = Extract<TabId, "patterns" | "textures">;

export const PLACEHOLDER_ITEMS: Record<PlaceholderTabId, readonly string[]> = {
  patterns: ["Hearts", "Stars", "Flowers", "Bows", "Butterflies", "Ribbons", "Polka dots", "Stripes", "Swirls", "Abstract"],
  textures: ["Marble", "Cat eye", "French tips", "Ombre", "Glitter gradient", "Watercolor", "Aurora"],
};

export const isPlaceholderTab = (tab: TabId): tab is PlaceholderTabId => tab in PLACEHOLDER_ITEMS;
