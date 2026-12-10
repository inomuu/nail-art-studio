import type { TabId } from "@/store/types";

/** What each later slice will put in its tab, as listed in the brief. */
export const PLACEHOLDER_ITEMS: Record<Exclude<TabId, "shapes">, readonly string[]> = {
  colors: ["Nude", "Pastel", "Korean", "Japanese", "Jelly", "Chrome", "Glitter", "Dark & Gothic"],
  brushes: ["Normal", "Fine liner", "Soft", "Glitter", "Gradient", "Dotting tool", "Eraser"],
  patterns: ["Hearts", "Stars", "Flowers", "Bows", "Butterflies", "Ribbons", "Polka dots", "Stripes", "Swirls", "Abstract"],
  decorations: ["Rhinestones", "Pearls", "Crystals", "Metallic charms", "3D flowers", "Tiny bows", "Jewelry"],
  textures: ["Marble", "Cat eye", "French tips", "Ombre", "Glitter gradient", "Watercolor", "Aurora"],
  materials: ["Glossy", "Matte", "Jelly", "Transparent", "Pearl", "Metallic", "Chrome", "Holographic", "Glitter"],
};
