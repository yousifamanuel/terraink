import { EFFECT_UNITS, effectBox, round } from "./effectSvg";
import type { BorderFillColors, BorderFillId } from "./types";

/** Stripes repeat this often (effect units), whatever the border width. */
const STRIPE_PERIOD = 50;
/** Icing dots: radius as a share of the border width, and a smallest radius. */
const ICING_RADIUS = 0.42;
const MIN_ICING_RADIUS = 6;
/** Gap between icing dots, as a share of their diameter. */
const ICING_SPACING = 1.15;

/** The band between the poster edge and the border (even-odd ring). */
function bandPath(width: number, height: number, inset: number): string {
  const w = round(width);
  const h = round(height);
  const i = round(inset);
  return `M0,0H${w}V${h}H0Z M${i},${i}V${round(h - i)}H${round(w - i)}V${i}Z`;
}

function candyStripes(width: number, height: number, inset: number, colors: BorderFillColors): string {
  const period = STRIPE_PERIOD;
  return (
    `<defs><pattern id="fx-stripes" width="${period}" height="${period}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    `<rect width="${period}" height="${period}" fill="${colors.base}"/>` +
    `<rect width="${round(period / 2)}" height="${period}" fill="${colors.pattern}"/></pattern></defs>` +
    `<path d="${bandPath(width, height, inset)}" fill="url(#fx-stripes)" fill-rule="evenodd"/>`
  );
}

/** Dots spread evenly along one side, corners included. */
function dotsAlong(from: number, to: number, step: number): number[] {
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: count + 1 }, (_, index) => from + ((to - from) * index) / count);
}

/** Piped icing: round dots along the inner edge of the band. */
function icing(width: number, height: number, inset: number, colors: BorderFillColors): string {
  const radius = Math.max(inset * ICING_RADIUS, MIN_ICING_RADIUS);
  const step = radius * 2 * ICING_SPACING;
  const left = inset;
  const right = width - inset;
  const top = inset;
  const bottom = height - inset;
  const dots: string[] = [];
  const dot = (x: number, y: number) =>
    dots.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(radius)}"/>`);
  for (const x of dotsAlong(left, right, step)) {
    dot(x, top);
    dot(x, bottom);
  }
  // Corners are already drawn by the top and bottom rows.
  for (const y of dotsAlong(top, bottom, step).slice(1, -1)) {
    dot(left, y);
    dot(right, y);
  }
  return (
    `<path d="${bandPath(width, height, inset)}" fill="${colors.base}" fill-rule="evenodd"/>` +
    `<g fill="${colors.pattern}">${dots.join("")}</g>`
  );
}

/**
 * Shapes for a patterned border, in effect units. `inset` is the border width
 * as a share of the shorter side; "plain" and a missing border draw nothing.
 */
export function buildBorderFill(
  id: BorderFillId,
  aspect: number,
  inset: number,
  colors: BorderFillColors,
): string {
  if (id === "plain" || !(inset > 0)) return "";
  const { width, height } = effectBox(aspect);
  const edge = inset * EFFECT_UNITS;
  if (id === "candyStripes") return candyStripes(width, height, edge, colors);
  if (id === "icing") return icing(width, height, edge, colors);
  return "";
}
