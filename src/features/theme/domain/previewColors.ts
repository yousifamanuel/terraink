import { DISPLAY_PALETTE_KEYS, type ThemeColorKey } from "./types";

/** How many colors a theme card shows. */
export const PREVIEW_COLOR_COUNT = 5;

/**
 * Colors a theme card may show, most important first (roughly by how much
 * of the poster they cover).
 */
const PREVIEW_CANDIDATE_KEYS: ThemeColorKey[] = [
  "map.land",
  "map.water",
  "map.roads.major",
  "map.parks",
  "map.buildings",
  "ui.text",
  "map.roads.minor_mid",
  "map.landcover",
  "map.rail",
  "map.roads.minor_high",
  "map.aeroway",
  "map.roads.path",
];

/** Colors closer than this (CIE76 distance) count as the same color. */
const MIN_COLOR_DISTANCE = 12;

type Lab = [number, number, number];

function hexToLab(hex: string): Lab | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value =
    match[1].length === 3 ? [...match[1]].map((c) => c + c).join("") : match[1];
  const [r, g, b] = [0, 2, 4].map((i) => {
    const channel = parseInt(value.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function labDistance(a: Lab, b: Lab): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Picks the colors a theme card shows: distinct colors first, in order of
 * importance; if a theme has fewer, the most different of the rest fill up
 * (so a card may show two shades of one color).
 *
 * `palette` follows DISPLAY_PALETTE_KEYS, as ThemeOption.palette does.
 */
export function pickPreviewColors(palette: string[]): string[] {
  const candidates: { order: number; color: string; lab: Lab }[] = [];
  PREVIEW_CANDIDATE_KEYS.forEach((key, order) => {
    const color = palette[DISPLAY_PALETTE_KEYS.indexOf(key)]
      ?.trim()
      .toUpperCase();
    const lab = color ? hexToLab(color) : null;
    if (!lab || candidates.some((c) => c.color === color)) return;
    candidates.push({ order, color, lab });
  });

  const picked: typeof candidates = [];
  const nearestPickedDistance = (lab: Lab) =>
    Math.min(...picked.map((p) => labDistance(lab, p.lab)));

  for (const candidate of candidates) {
    if (picked.length >= PREVIEW_COLOR_COUNT) break;
    if (
      picked.length === 0 ||
      nearestPickedDistance(candidate.lab) >= MIN_COLOR_DISTANCE
    ) {
      picked.push(candidate);
    }
  }

  while (picked.length < PREVIEW_COLOR_COUNT) {
    const rest = candidates.filter((c) => !picked.includes(c));
    if (rest.length === 0) break;
    const mostDifferent = rest.reduce((best, c) =>
      nearestPickedDistance(c.lab) > nearestPickedDistance(best.lab) ? c : best,
    );
    picked.push(mostDifferent);
  }

  return orderForCard(picked).map((p) => p.color);
}

/** Below this chroma, or this lightness, a color counts as gray or black,
 * so its hue is ignored. */
const MIN_HUE_CHROMA = 8;
const MIN_HUE_LIGHTNESS = 15;
/** Hues further apart than this (degrees) count as different colors. */
const HUE_OUTLIER_GAP = 50;
/** How many degrees of hue gap weigh as much as doubling the chroma. */
const HUE_GAP_WEIGHT = 30;
/** Below this score no color stands out and the card is plain shades. */
const MIN_STANDOUT_SCORE = 1.5;

const chroma = (lab: Lab) => Math.hypot(lab[1], lab[2]);
const hue = (lab: Lab) =>
  ((Math.atan2(lab[2], lab[1]) * 180) / Math.PI + 360) % 360;
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const hasHue = (lab: Lab) =>
  chroma(lab) >= MIN_HUE_CHROMA && lab[0] >= MIN_HUE_LIGHTNESS;

/**
 * Card order: dark to light, left to right. The color that stands out most
 * moves to the second place; a second color of a clearly different hue, if
 * any, goes to the far right.
 */
function orderForCard<T extends { lab: Lab }>(picked: T[]): T[] {
  const sorted = [...picked].sort((a, b) => a.lab[0] - b.lab[0]);
  if (sorted.length < 3) return sorted;

  // How far a color's hue is from the nearest other hue (0 for grays).
  const hueGap = (c: T) => {
    if (!hasHue(c.lab)) return 0;
    const gaps = picked
      .filter((o) => o !== c && hasHue(o.lab))
      .map((o) => {
        const d = Math.abs(hue(c.lab) - hue(o.lab)) % 360;
        return Math.min(d, 360 - d);
      });
    return gaps.length ? Math.min(...gaps) : 0;
  };
  // Stands out by being more colorful than the rest, or by its hue.
  const score = (c: T) => {
    const others = picked.filter((o) => o !== c).map((o) => chroma(o.lab));
    return (
      chroma(c.lab) / Math.max(median(others), 5) + hueGap(c) / HUE_GAP_WEIGHT
    );
  };

  const ranked = [...picked].sort((a, b) => score(b) - score(a));
  const accent = ranked[0];
  if (score(accent) < MIN_STANDOUT_SCORE) return sorted;

  const end = ranked.slice(1).find((c) => hueGap(c) >= HUE_OUTLIER_GAP);
  const [first, ...others] = sorted.filter((c) => c !== accent && c !== end);
  return [first, accent, ...others, ...(end ? [end] : [])];
}
