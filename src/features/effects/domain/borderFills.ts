import { BORDER_FILL_SETTINGS as SET } from "./effectSettings";
import { EFFECT_UNITS, effectBox, round } from "./effectSvg";
import type { BorderFillColors, BorderFillId } from "./types";

/** The band between the poster edge and the border (even-odd ring). */
function bandPath(width: number, height: number, inset: number): string {
  const w = round(width);
  const h = round(height);
  const i = round(inset);
  return `M0,0H${w}V${h}H0Z M${i},${i}V${round(h - i)}H${round(w - i)}V${i}Z`;
}

function candyStripes(width: number, height: number, inset: number, colors: BorderFillColors): string {
  const { period } = SET.candyStripes;
  return (
    `<defs><pattern id="fx-stripes" width="${period}" height="${period}" patternUnits="userSpaceOnUse" patternTransform="rotate(${SET.candyStripes.angle})">` +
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

/**
 * Icing on a cookie: solid from the map outward, ending in a wavy edge of
 * round bumps with the band's own color showing outside of it.
 */
function icing(width: number, height: number, inset: number, colors: BorderFillColors): string {
  const radius = inset * SET.icing.radius;
  const step = radius * 2 * SET.icing.spacing;
  // Centers of the bumps; everything inside this line is filled.
  const line = inset * SET.icing.rim + radius;
  const right = width - line;
  const bottom = height - line;
  const bumps: string[] = [];
  const bump = (x: number, y: number) =>
    bumps.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(radius)}"/>`);
  for (const x of dotsAlong(line, right, step)) {
    bump(x, line);
    bump(x, bottom);
  }
  // Corners are already drawn by the top and bottom rows.
  for (const y of dotsAlong(line, bottom, step).slice(1, -1)) {
    bump(line, y);
    bump(right, y);
  }
  const [l, r, t, b] = [line, right, line, bottom].map(round);
  // A little past the band, so the icing and the border line become one.
  const inner = inset * (1 + SET.icing.overlap);
  const i = round(inner);
  return (
    `<path d="${bandPath(width, height, inset)}" fill="${colors.base}" fill-rule="evenodd"/>` +
    `<clipPath id="fx-band"><path d="${bandPath(width, height, inner)}" clip-rule="evenodd"/></clipPath>` +
    `<g fill="${colors.pattern}" clip-path="url(#fx-band)">` +
    `<path d="M${l},${t}H${r}V${b}H${l}Z M${i},${i}V${round(height - inner)}H${round(width - inner)}V${i}Z" fill-rule="evenodd"/>` +
    `${bumps.join("")}</g>`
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
