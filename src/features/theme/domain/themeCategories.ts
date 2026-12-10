/** Theme categories for the Theme tab, in display order. */
export type ThemeCategoryId =
  | "neutral"
  | "sand"
  | "warm"
  | "water"
  | "green"
  | "light"
  | "dark"
  | "electric";

export interface ThemeCategory {
  id: ThemeCategoryId;
  /** Small color dot shown on the category tab. */
  color: string;
  /** A theme can be in several categories. */
  themeIds: string[];
}

export const THEME_CATEGORIES: ThemeCategory[] = [
  {
    id: "neutral",
    color: "#A6A6A6",
    themeIds: [
      "carrara",
      "graphite",
      "noir",
      "japanese_ink",
      "contrast_zones",
      "parchment",
      "slate",
    ],
  },
  {
    id: "sand",
    color: "#E4CF92",
    themeIds: ["sandstone", "desert", "rustic", "vineyard", "honeycomb"],
  },
  {
    id: "warm",
    color: "#C8742E",
    themeIds: [
      "amber",
      "autumn",
      "copper",
      "heatwave",
      "terracotta",
      "rustic",
      "vineyard",
      "bronze",
      "wine",
      "honeycomb",
    ],
  },
  {
    id: "water",
    color: "#4FA3B8",
    themeIds: [
      "terracotta",
      "copper_patina",
      "ocean",
      "mono_blue",
      "blueprint",
      "forest",
      "florida_beach",
      "lagoon",
      "meadow",
      "harbor",
      "shoreline",
      "pink_gum",
    ],
  },
  {
    id: "green",
    color: "#5FA36A",
    themeIds: [
      "sage",
      "forest",
      "emerald",
      "copper_patina",
      "meadow",
      "shoreline",
    ],
  },
  {
    id: "light",
    color: "#F0C6CC",
    themeIds: [
      "blush",
      "coral",
      "pastel_dream",
      "sage",
      "lagoon",
      "shoreline",
      "parchment",
      "pink_gum",
    ],
  },
  {
    id: "dark",
    color: "#1B2438",
    themeIds: [
      "midnight_blue",
      "old_navy",
      "blueprint",
      "heatwave",
      "ruby",
      "emerald",
      "noir",
      "graphite",
      "miami_night",
      "palm_dusk",
      "florida_beach",
      "harbor",
      "bronze",
      "slate",
      "wine",
    ],
  },
  {
    id: "electric",
    color: "#FF2BD6",
    themeIds: ["neon", "cyber", "miami_night"],
  },
];

/** Themes of one category, kept in the list's own order. */
export function themesInCategory<T extends { id: string }>(
  themes: T[],
  categoryId: ThemeCategoryId,
): T[] {
  const ids = THEME_CATEGORIES.find((c) => c.id === categoryId)?.themeIds ?? [];
  return themes.filter((theme) => ids.includes(theme.id));
}
