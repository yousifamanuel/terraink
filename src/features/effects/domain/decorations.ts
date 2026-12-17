import { round, seededRandom } from "./effectSvg";
import type { DecorationColors, DecorationId, EffectRect } from "./types";

/**
 * Sizes below are in "design units": the decorations were designed on a
 * poster 300 units wide. One design unit is this many effect units.
 */
const U = 1000 / 300;
/** Effect units² in one design poster (300 × 400), for densities. */
const DESIGN_AREA = 300 * 400 * U * U;

/** Light string bulbs, in order along the wire. */
const BULB_COLORS = ["#FF5A5A", "#FFD25A", "#5AD17A", "#5AA8FF"];
/** Highlight on baubles, and the snow cap. */
const SHINE = "#FFFFFF";

type Random = () => number;

/** Count for a density given per design poster, scaled to the area. */
function countFor(rect: EffectRect, perPoster: number): number {
  return Math.round((perPoster * rect.width * rect.height) / DESIGN_AREA);
}

/** Round dots at random spots (snow, frost). Radius in design units. */
function dots(
  rect: EffectRect,
  random: Random,
  perPoster: number,
  maxRadius: number,
  color: string,
  opacity: [number, number] = [0.45, 0.95],
): string {
  let out = "";
  for (let index = 0; index < countFor(rect, perPoster); index += 1) {
    const x = rect.x + random() * rect.width;
    const y = rect.y + random() * rect.height;
    const radius = (0.5 + random() * maxRadius) * U;
    const alpha = opacity[0] + random() * (opacity[1] - opacity[0]);
    out += `<circle cx="${round(x)}" cy="${round(y)}" r="${round(radius)}" fill="${color}" opacity="${round(alpha * 100) / 100}"/>`;
  }
  return out;
}

/** Six arms with two small branches each. Size in effect units. */
function snowflake(x: number, y: number, size: number, stroke: number, color: string): string {
  let d = "";
  for (let arm = 0; arm < 6; arm += 1) {
    const angle = (arm * Math.PI) / 3;
    const endX = x + Math.cos(angle) * size;
    const endY = y + Math.sin(angle) * size;
    const midX = x + Math.cos(angle) * size * 0.55;
    const midY = y + Math.sin(angle) * size * 0.55;
    d += `M${round(x)},${round(y)}L${round(endX)},${round(endY)}`;
    for (const turn of [0.5, -0.5]) {
      d += `M${round(midX)},${round(midY)}L${round(midX + Math.cos(angle + turn) * size * 0.3)},${round(midY + Math.sin(angle + turn) * size * 0.3)}`;
    }
  }
  return `<path d="${d}" stroke="${color}" stroke-width="${round(stroke)}" stroke-linecap="round" fill="none"/>`;
}

/** Four-pointed twinkle. Size in effect units. */
function sparkle(x: number, y: number, size: number): string {
  const [l, r, t, b] = [x - size, x + size, y - size, y + size].map(round);
  const [cx, cy] = [round(x), round(y)];
  return `M${cx},${t}Q${cx},${cy} ${r},${cy}Q${cx},${cy} ${cx},${b}Q${cx},${cy} ${l},${cy}Q${cx},${cy} ${cx},${t}Z`;
}

function snow(rect: EffectRect, random: Random, colors: DecorationColors): string {
  return dots(rect, random, 170, 1.9, colors.snow);
}

function snowflakes(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const { x, y, width, height } = rect;
  const flakes = [
    [x + 18 * U, y + 18 * U, 34, 2.2],
    [x + width - 16 * U, y + 26 * U, 26, 2],
    [x + width - 38 * U, y + height * 0.75, 16, 1.4],
    [x + 40 * U, y + height * 0.62, 12, 1.2],
    [x + width / 2, y + 40 * U, 10, 1],
  ];
  return (
    flakes.map(([fx, fy, size, stroke]) => snowflake(fx, fy, size * U, stroke * U, colors.snow)).join("") +
    dots(rect, random, 50, 1.1, colors.snow)
  );
}

/** A wavy band of snow along the top with a few drops hanging from it. */
function snowCap(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const { x, y, width } = rect;
  const step = 15 * U;
  let d = `M${round(x)},${round(y)}H${round(x + width)}V${round(y + 12 * U)}`;
  for (let at = x + width; at > x; at -= step) {
    const next = Math.max(x, at - step);
    const dip = y + (10 + random() * 8) * U;
    d += `Q${round((at + next) / 2)},${round(dip + 8 * U)} ${round(next)},${round(dip)}`;
  }
  let drops = "";
  const dropCount = Math.max(3, Math.round((9 * width) / (300 * U)));
  for (let index = 0; index < dropCount; index += 1) {
    const dropX = x + (10 * U + random() * (width - 20 * U));
    drops += `<ellipse cx="${round(dropX)}" cy="${round(y + (20 + random() * 6) * U)}" rx="${round(2.6 * U)}" ry="${round((4 + random() * 6) * U)}" fill="${SHINE}"/>`;
  }
  // Always white, with a faint edge so it also shows on a light map.
  return (
    `<path d="${d}Z" fill="${SHINE}" stroke="${colors.ink}" stroke-opacity="0.3" stroke-width="${round(1.2 * U)}"/>` +
    drops +
    dots(rect, random, 60, 1.3, colors.ink, [0.25, 0.5])
  );
}

/** Baubles on threads of different lengths from the top edge. */
function baubles(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const { x, y, width } = rect;
  const spots = [0.07, 0.19, 0.33, 0.5, 0.65, 0.8, 0.93];
  const shades = [colors.accent, colors.ink];
  let out = "";
  spots.forEach((spot, index) => {
    const at = x + spot * width;
    const length = (28 + ((index * 37) % 5) * 14) * U;
    const radius = (8 + (index % 3) * 3) * U;
    const capTop = y + length - U;
    const center = y + length + 3 * U + radius;
    out +=
      `<line x1="${round(at)}" y1="${round(y)}" x2="${round(at)}" y2="${round(y + length)}" stroke="${colors.ink}" stroke-width="${round(0.8 * U)}" opacity="0.8"/>` +
      `<rect x="${round(at - 3 * U)}" y="${round(capTop)}" width="${round(6 * U)}" height="${round(4 * U)}" fill="${colors.ink}"/>` +
      `<circle cx="${round(at)}" cy="${round(center)}" r="${round(radius)}" fill="${shades[index % 2]}"/>` +
      `<circle cx="${round(at - radius * 0.35)}" cy="${round(center - radius * 0.4)}" r="${round(radius * 0.28)}" fill="${SHINE}" opacity="0.55"/>`;
  });
  return out + dots(rect, random, 40, 1, colors.snow);
}

/** A string of colored bulbs hanging in swags across the top. */
function lights(rect: EffectRect, _random: Random, colors: DecorationColors): string {
  const { x, y, width } = rect;
  const swags = Math.max(2, Math.round(width / (150 * U)));
  const span = width / swags;
  const sag = 38 * U;
  let wire = "";
  let bulbs = "";
  let bulbIndex = 0;
  for (let swag = 0; swag < swags; swag += 1) {
    const x0 = x + swag * span;
    const x1 = x0 + span;
    const top = y + 4 * U;
    const control = top + sag * 2;
    wire += `M${round(x0)},${round(top)}Q${round((x0 + x1) / 2)},${round(control)} ${round(x1)},${round(top)}`;
    const count = Math.max(6, Math.round(span / (14 * U)));
    for (let index = 1; index < count; index += 1) {
      const t = index / count;
      const bx = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
      const by = (1 - t) ** 2 * top + 2 * (1 - t) * t * control + t * t * top + 5 * U;
      const color = BULB_COLORS[bulbIndex % BULB_COLORS.length];
      bulbIndex += 1;
      bulbs +=
        `<circle cx="${round(bx)}" cy="${round(by)}" r="${round(7 * U)}" fill="${color}" opacity="0.55" filter="url(#fx-glow)"/>` +
        `<ellipse cx="${round(bx)}" cy="${round(by)}" rx="${round(2.6 * U)}" ry="${round(3.6 * U)}" fill="${color}"/>`;
    }
  }
  return (
    `<defs><filter id="fx-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="${round(3 * U)}"/></filter></defs>` +
    `<path d="${wire}" stroke="${colors.ink}" stroke-width="${round(1.2 * U)}" fill="none" opacity="0.5"/>${bulbs}`
  );
}

/** Twinkles scattered over the upper part of the map. */
function sparkles(rect: EffectRect, random: Random, colors: DecorationColors): string {
  let d = "";
  let faint = "";
  for (let index = 0; index < countFor(rect, 26); index += 1) {
    const shape = sparkle(
      rect.x + random() * rect.width,
      rect.y + random() * rect.height * 0.72,
      (2 + random() * 6) * U,
    );
    if (random() < 0.4) faint += shape;
    else d += shape;
  }
  return `<path d="${d}" fill="${colors.ink}"/><path d="${faint}" fill="${colors.ink}" opacity="0.55"/>`;
}

const DRAW: Record<Exclude<DecorationId, "none">, typeof snow> = {
  snow,
  snowflakes,
  snowCap,
  baubles,
  lights,
  sparkles,
};

/** Fixed seed per decoration: it looks the same on every render. */
const SEEDS: Record<Exclude<DecorationId, "none">, number> = {
  snow: 97,
  snowflakes: 211,
  snowCap: 307,
  baubles: 401,
  lights: 503,
  sparkles: 601,
};

/**
 * Shapes for a decoration, in effect units, clipped to `rect` (the area
 * inside the border). "none" draws nothing.
 */
export function buildDecoration(
  id: DecorationId,
  rect: EffectRect,
  colors: DecorationColors,
): string {
  if (id === "none" || !DRAW[id] || rect.width <= 0 || rect.height <= 0) return "";
  const shapes = DRAW[id](rect, seededRandom(SEEDS[id]), colors);
  return (
    `<clipPath id="fx-clip"><rect x="${round(rect.x)}" y="${round(rect.y)}" width="${round(rect.width)}" height="${round(rect.height)}"/></clipPath>` +
    `<g clip-path="url(#fx-clip)">${shapes}</g>`
  );
}
