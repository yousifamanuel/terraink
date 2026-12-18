import type { EffectRect } from "./types";

/**
 * Effects are drawn as SVG in "effect units": the poster's shorter side is
 * 1000, so one drawing fits the preview and every export size alike.
 */
export const EFFECT_UNITS = 1000;

/** Typical poster (A-series portrait) when the real aspect isn't known. */
const DEFAULT_ASPECT = 1 / Math.SQRT2;

/** Poster size in effect units for a width ÷ height aspect. */
export function effectBox(aspect: number): { width: number; height: number } {
  const safe = Number.isFinite(aspect) && aspect > 0 ? aspect : DEFAULT_ASPECT;
  return safe >= 1
    ? { width: EFFECT_UNITS * safe, height: EFFECT_UNITS }
    : { width: EFFECT_UNITS, height: EFFECT_UNITS / safe };
}

/** The area inside a border of the given inset (share of the shorter side). */
export function innerRect(aspect: number, inset: number): EffectRect {
  const box = effectBox(aspect);
  const edge = Math.max(0, inset) * EFFECT_UNITS;
  return {
    x: edge,
    y: edge,
    width: Math.max(0, box.width - edge * 2),
    height: Math.max(0, box.height - edge * 2),
  };
}

/** Draws thrown away first, so nearby seeds give unrelated numbers. */
const WARM_UP_STEPS = 4;

/** Same numbers on every run, so the preview and the export match. */
export function seededRandom(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
  // The first numbers from a small seed are tiny; skip them.
  for (let step = 0; step < WARM_UP_STEPS; step += 1) next();
  return next;
}

/** One decimal is plenty at 1000 units and keeps the markup short. */
export function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Wraps drawn shapes in an SVG document. Without a pixel size it stretches to
 * its box (preview); with one it renders sharp at that size (exports).
 */
export function effectSvgDocument(
  body: string,
  aspect: number,
  pixelSize?: { width: number; height: number },
): string {
  if (!body) return "";
  const box = effectBox(aspect);
  const size = pixelSize
    ? `width="${Math.round(pixelSize.width)}" height="${Math.round(pixelSize.height)}"`
    : 'width="100%" height="100%"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${round(box.width)} ${round(box.height)}" ${size} preserveAspectRatio="none">${body}</svg>`;
}

export function svgDataUrl(svg: string): string {
  return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : "";
}
