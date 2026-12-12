export const COLLECTION_IDS = ["nude", "pastel", "korean", "japanese", "jelly", "chrome", "glitter", "gothic"] as const;
export type CollectionId = (typeof COLLECTION_IDS)[number];

export interface NamedColor {
  name: string;
  hex: string;
}

export interface ColorCollection {
  label: string;
  colors: readonly NamedColor[];
}

const c = (name: string, hex: string): NamedColor => ({ name, hex });

/** Original palettes, each of eight polish colours. */
export const COLLECTIONS: Record<CollectionId, ColorCollection> = {
  nude: {
    label: "Nude Collection",
    colors: [
      c("Porcelain", "#f5e1d8"), c("Sheer peach", "#efc9b6"), c("Latte", "#d9ae94"), c("Rose beige", "#d8a79b"),
      c("Caramel", "#bf8a68"), c("Mocha", "#8f6650"), c("Dusty blush", "#e3b7b0"), c("Oat", "#e6d3bd"),
    ],
  },
  pastel: {
    label: "Pastel Collection",
    colors: [
      c("Cotton candy", "#f9c6dc"), c("Baby blue", "#bcdcf5"), c("Mint cream", "#c5ecd9"), c("Lemon chiffon", "#fbf0b6"),
      c("Lavender haze", "#d9cdf2"), c("Peach fizz", "#fcd2bd"), c("Lilac", "#e6c9ee"), c("Sky whisper", "#d3eaf4"),
    ],
  },
  korean: {
    label: "Korean Nail Colors",
    colors: [
      c("Milk tea", "#d7b8a4"), c("Peach glaze", "#f3bfae"), c("Strawberry milk", "#f4b8c5"), c("Soft mauve", "#c9a0b0"),
      c("Cloud grey", "#cfd3da"), c("Cream soda", "#f1e2c4"), c("Rose latte", "#d49a98"), c("Dewy plum", "#b784a0"),
    ],
  },
  japanese: {
    label: "Japanese Nail Colors",
    colors: [
      c("Sakura", "#f7d3dc"), c("Matcha", "#b5cc9c"), c("Indigo mist", "#6f86b5"), c("Ume", "#d0708c"),
      c("Kinako", "#dcc6a0"), c("Wisteria", "#b9a4d8"), c("Shiroi", "#fbf8f0"), c("Beni", "#c43c4f"),
    ],
  },
  jelly: {
    label: "Jelly Colors",
    colors: [
      c("Cherry jelly", "#e0405a"), c("Peach jelly", "#ff9a7b"), c("Lime jelly", "#a3dc6a"), c("Grape jelly", "#9a5fd0"),
      c("Sea glass", "#58c4c0"), c("Berry jelly", "#c2306e"), c("Honey jelly", "#f2b13a"), c("Blue jelly", "#4f8fe0"),
    ],
  },
  chrome: {
    label: "Chrome Colors",
    colors: [
      c("Silver mirror", "#d5d8dd"), c("Champagne", "#e6cfa4"), c("Rose gold", "#e0a58f"), c("Gunmetal", "#7c818a"),
      c("Gold", "#d9ae45"), c("Copper", "#b9704a"), c("Ice blue", "#b4d0e6"), c("Violet steel", "#9a8ab8"),
    ],
  },
  glitter: {
    label: "Glitter Colors",
    colors: [
      c("Stardust", "#f3e3b8"), c("Pink sparkle", "#f08cb7"), c("Aqua shimmer", "#7fd6e0"), c("Golden hour", "#f0c24a"),
      c("Amethyst", "#b58ae0"), c("Silver snow", "#e9ecf0"), c("Ruby glitz", "#d62f55"), c("Emerald dust", "#4fbf8f"),
    ],
  },
  gothic: {
    label: "Dark & Gothic Colors",
    colors: [
      c("Midnight", "#1d1b26"), c("Blood wine", "#6e1327"), c("Raven", "#2b2b30"), c("Deep plum", "#47213f"),
      c("Forest night", "#1f3a30"), c("Slate", "#4a4f5c"), c("Black cherry", "#3b0f1e"), c("Ash violet", "#5a4a6e"),
    ],
  },
};
