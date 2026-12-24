import type { ResolvedTheme } from "@/features/theme/domain/types";

/** Pictures drawn over the map, inside the border (none = off). */
export const DECORATIONS = [
  "none",
  "snow",
  "snowflakes",
  "snowCap",
  "baubles",
  "lights",
  "sparkles",
] as const;
export type DecorationId = (typeof DECORATIONS)[number];

/** What fills the border band: the plain border color or a pattern. */
export const BORDER_FILLS = ["plain", "candyStripes", "icing"] as const;
export type BorderFillId = (typeof BORDER_FILLS)[number];

export function isDecorationId(value: unknown): value is DecorationId {
  return DECORATIONS.includes(value as DecorationId);
}

export function isBorderFillId(value: unknown): value is BorderFillId {
  return BORDER_FILLS.includes(value as BorderFillId);
}

/** Theme colors a decoration is painted in. */
export interface DecorationColors {
  /** Snow and snowflakes: white, or the text color on a light map. */
  snow: string;
  /** Threads, sparkles and fine dots. */
  ink: string;
  /** Baubles alternate between this and the ink color. */
  accent: string;
}

/** What the density and size sliders set, as factors (1 = 100%). */
export interface DecorationLook {
  density: number;
  /** Every piece gets a random size between these two. */
  size: [min: number, max: number];
}

/** Border colors a pattern is painted in. */
export interface BorderFillColors {
  /** The band's own color. */
  base: string;
  /** The pattern on top (stripes, icing). */
  pattern: string;
}

/** A rectangle in effect units (the poster's shorter side is 1000). */
export interface EffectRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where a decoration is drawn, and the spots in it that stay free. */
export interface DecorationArea extends EffectRect {
  keepFree?: EffectRect[];
}

/** Relative brightness 0–1 of a #rgb / #rrggbb color (0.5 if unreadable). */
function brightness(hex: string): number {
  const value = String(hex ?? "").trim().replace(/^#/, "");
  const full = value.length === 3 ? value.replace(/(.)/g, "$1$1") : value;
  if (!/^[0-9a-f]{6}$/i.test(full)) return 0.5;
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Above this brightness white snow would not show on the map. */
const LIGHT_MAP = 0.62;

export function decorationColors(theme: ResolvedTheme): DecorationColors {
  return {
    snow: brightness(theme.map.land) > LIGHT_MAP ? theme.ui.text : "#FFFFFF",
    ink: theme.ui.text,
    accent: theme.map.roads.major,
  };
}
