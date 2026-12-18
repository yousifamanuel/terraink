import { EFFECT_UNITS, round, seededRandom } from "./effectSvg";
import { DECORATION_SETTINGS as SET, type DotSettings, type Range } from "./effectSettings";
import type { DecorationColors, DecorationId, EffectRect } from "./types";

/** One design unit (see effectSettings) in effect units. */
const U = EFFECT_UNITS / SET.designWidth;
/** Effect units² in one design poster, for counts per poster. */
const DESIGN_AREA = SET.designWidth * SET.designHeight * U * U;

type Random = () => number;

/** A placed shape: its center and size, in effect units. */
interface Piece {
  x: number;
  y: number;
  size: number;
}

/** A number picked between the two ends of a range. */
function between(random: Random, [min, max]: Range): number {
  return min + random() * (max - min);
}

/**
 * The one shuffle every decoration uses: moves a piece by up to `move` in
 * each direction and grows or shrinks it by up to `grow`, then hands it back.
 */
function shuffle<T extends Piece>(piece: T, random: Random, move: number, grow: number): T {
  const spread = () => random() * 2 - 1;
  return {
    ...piece,
    x: piece.x + spread() * move,
    y: piece.y + spread() * move,
    size: piece.size * (1 + spread() * grow),
  };
}

/** Top of each row when `rows` rows share the area evenly, first at the top edge. */
function rowTops(rect: EffectRect, rows: number): number[] {
  const count = Math.max(1, Math.round(rows));
  return Array.from({ length: count }, (_, row) => rect.y + (rect.height * row) / count);
}

/** A count picked from the range, scaled from the design poster to this area. */
function countFor(rect: EffectRect, perPoster: Range, random: Random): number {
  return Math.round((between(random, perPoster) * rect.width * rect.height) / DESIGN_AREA);
}

/** Round dots at random spots (snow, frost). */
function dots(rect: EffectRect, random: Random, spec: DotSettings, colors: DecorationColors): string {
  let out = "";
  const count = countFor(rect, spec.count, random);
  for (let index = 0; index < count; index += 1) {
    const x = rect.x + random() * rect.width;
    const y = rect.y + random() * rect.height;
    const radius = between(random, spec.radius) * U;
    const alpha = between(random, spec.opacity);
    out += `<circle cx="${round(x)}" cy="${round(y)}" r="${round(radius)}" fill="${colors[spec.color]}" opacity="${round(alpha * 100) / 100}"/>`;
  }
  return out;
}

/** Six arms with two small branches each. Size in effect units. */
function snowflake(x: number, y: number, size: number, stroke: number, color: string): string {
  const branch = SET.snowflakes.branch;
  let d = "";
  for (let arm = 0; arm < 6; arm += 1) {
    const angle = (arm * Math.PI) / 3;
    const endX = x + Math.cos(angle) * size;
    const endY = y + Math.sin(angle) * size;
    const midX = x + Math.cos(angle) * size * branch.at;
    const midY = y + Math.sin(angle) * size * branch.at;
    d += `M${round(x)},${round(y)}L${round(endX)},${round(endY)}`;
    for (const turn of [branch.turn, -branch.turn]) {
      const length = size * branch.length;
      d += `M${round(midX)},${round(midY)}L${round(midX + Math.cos(angle + turn) * length)},${round(midY + Math.sin(angle + turn) * length)}`;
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
  return dots(rect, random, SET.snow.dots, colors);
}

function snowflakes(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const spec = SET.snowflakes;
  return (
    spec.flakes
      .map((flake) => ({
        x: rect.x + flake.x * rect.width,
        y: rect.y + flake.y * rect.height,
        size: flake.size * U,
      }))
      .map((flake) => shuffle(flake, random, spec.move * U, spec.grow))
      .map((flake) => snowflake(flake.x, flake.y, flake.size, flake.size * spec.stroke, colors.snow))
      .join("") + dots(rect, random, spec.dots, colors)
  );
}

/** A wavy band of snow along the top with a few drops hanging from it. */
function snowCap(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const spec = SET.snowCap;
  const { x, y, width } = rect;
  const step = spec.wave * U;
  let d = `M${round(x)},${round(y)}H${round(x + width)}V${round(y + spec.depth * U)}`;
  for (let at = x + width; at > x; at -= step) {
    const next = Math.max(x, at - step);
    const dip = y + between(random, spec.dip) * U;
    d += `Q${round((at + next) / 2)},${round(dip + spec.curve * U)} ${round(next)},${round(dip)}`;
  }
  const drop = spec.drops;
  let drops = "";
  const dropCount = Math.max(drop.min, Math.round((drop.perPoster * width) / (SET.designWidth * U)));
  for (let index = 0; index < dropCount; index += 1) {
    const dropX = x + drop.margin * U + random() * (width - 2 * drop.margin * U);
    drops += `<ellipse cx="${round(dropX)}" cy="${round(y + between(random, drop.y) * U)}" rx="${round(drop.width * U)}" ry="${round(between(random, drop.length) * U)}" fill="${SET.colors.shine}"/>`;
  }
  // Always the shine color, with a faint edge so it also shows on a light map.
  return (
    `<path d="${d}Z" fill="${SET.colors.shine}" stroke="${colors.ink}" stroke-opacity="${spec.edge.opacity}" stroke-width="${round(spec.edge.width * U)}"/>` +
    drops +
    dots(rect, random, spec.dots, colors)
  );
}

/** Rows of baubles on threads of different lengths, the first from the top edge. */
function baubles(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const spec = SET.baubles;
  const { x, width } = rect;
  const shades = [colors.accent, colors.ink];
  let out = "";
  for (const y of rowTops(rect, spec.rows)) {
    if (y > rect.y) {
      out += `<line x1="${round(x)}" y1="${round(y)}" x2="${round(x + width)}" y2="${round(y)}" stroke="${colors.ink}" stroke-width="${round(spec.garland.width * U)}" opacity="${spec.garland.opacity}"/>`;
    }
    out += baubleRow(x, y, width, random, colors, shades);
  }
  return out + dots(rect, random, spec.dots, colors);
}

/** One row of baubles hanging from the line at `y`. */
function baubleRow(
  x: number,
  y: number,
  width: number,
  random: Random,
  colors: DecorationColors,
  shades: string[],
): string {
  const spec = SET.baubles;
  let out = "";
  spec.items.forEach((item, index) => {
    // x: where the thread hangs, y: its length, size: the bauble's radius.
    const piece = shuffle(
      { x: x + item.at * width, y: item.thread * U, size: item.radius * U },
      random,
      spec.move * U,
      spec.grow,
    );
    const at = piece.x;
    const length = Math.max(spec.minThread * U, piece.y);
    const radius = piece.size;
    const capTop = y + length - U;
    const center = y + length + spec.cap.gap * U + radius;
    out +=
      `<line x1="${round(at)}" y1="${round(y)}" x2="${round(at)}" y2="${round(y + length)}" stroke="${colors.ink}" stroke-width="${round(spec.thread.width * U)}" opacity="${spec.thread.opacity}"/>` +
      `<rect x="${round(at - (spec.cap.width / 2) * U)}" y="${round(capTop)}" width="${round(spec.cap.width * U)}" height="${round(spec.cap.height * U)}" fill="${colors.ink}"/>` +
      `<circle cx="${round(at)}" cy="${round(center)}" r="${round(radius)}" fill="${shades[index % shades.length]}"/>` +
      `<circle cx="${round(at - radius * spec.shine.x)}" cy="${round(center - radius * spec.shine.y)}" r="${round(radius * spec.shine.size)}" fill="${SET.colors.shine}" opacity="${spec.shine.opacity}"/>`;
  });
  return out;
}

/** Strings of colored bulbs hanging in swags, in rows down the map. */
function lights(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const spec = SET.lights;
  const palette = SET.colors.bulbs;
  const { x, width } = rect;
  const swags = Math.max(spec.minSwags, Math.round(width / (spec.swagWidth * U)));
  const span = width / swags;
  let wire = "";
  let bulbs = "";
  let bulbIndex = Math.floor(random() * palette.length);
  for (const y of rowTops(rect, spec.rows)) for (let swag = 0; swag < swags; swag += 1) {
    const x0 = x + swag * span;
    const x1 = x0 + span;
    const top = y + spec.top * U;
    // Each swag hangs a little lower or higher.
    const sag = shuffle({ x: 0, y: 0, size: spec.sag * U }, random, 0, spec.sagGrow).size;
    const control = top + sag * 2;
    wire += `M${round(x0)},${round(top)}Q${round((x0 + x1) / 2)},${round(control)} ${round(x1)},${round(top)}`;
    const count = Math.max(spec.minBulbs, Math.round(span / (spec.bulbSpacing * U)));
    for (let index = 1; index < count; index += 1) {
      const t = index / count;
      const bx = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
      const by = (1 - t) ** 2 * top + 2 * (1 - t) * t * control + t * t * top + spec.bulbDrop * U;
      const color = palette[bulbIndex % palette.length];
      bulbIndex += 1;
      const bulb = shuffle({ x: bx, y: by, size: U }, random, spec.move * U, spec.grow);
      bulbs +=
        `<circle cx="${round(bulb.x)}" cy="${round(bulb.y)}" r="${round(spec.glow.radius * bulb.size)}" fill="${color}" opacity="${spec.glow.opacity}" filter="url(#fx-glow)"/>` +
        `<ellipse cx="${round(bulb.x)}" cy="${round(bulb.y)}" rx="${round(spec.bulb.width * bulb.size)}" ry="${round(spec.bulb.height * bulb.size)}" fill="${color}"/>`;
    }
  }
  return (
    `<defs><filter id="fx-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="${round(spec.glow.blur * U)}"/></filter></defs>` +
    `<path d="${wire}" stroke="${colors.ink}" stroke-width="${round(spec.wire.width * U)}" fill="none" opacity="${spec.wire.opacity}"/>${bulbs}`
  );
}

/** Twinkles scattered over the map (`area`: share of the height from the top). */
function sparkles(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const spec = SET.sparkles;
  let d = "";
  let faint = "";
  const count = countFor(rect, spec.count, random);
  for (let index = 0; index < count; index += 1) {
    const shape = sparkle(
      rect.x + random() * rect.width,
      rect.y + random() * rect.height * spec.area,
      between(random, spec.size) * U,
    );
    if (random() < spec.faintShare) faint += shape;
    else d += shape;
  }
  return `<path d="${d}" fill="${colors.ink}"/><path d="${faint}" fill="${colors.ink}" opacity="${spec.faintOpacity}"/>`;
}

const DRAW: Record<Exclude<DecorationId, "none">, typeof snow> = {
  snow,
  snowflakes,
  snowCap,
  baubles,
  lights,
  sparkles,
};

/**
 * Shapes for a decoration, in effect units, clipped to `rect` (the area
 * inside the border). "none" draws nothing. A new `seed` shuffles where the
 * pieces sit and how big they are; each decoration adds its own base seed.
 */
export function buildDecoration(
  id: DecorationId,
  rect: EffectRect,
  colors: DecorationColors,
  seed = 0,
): string {
  if (id === "none" || !DRAW[id] || rect.width <= 0 || rect.height <= 0) return "";
  const shapes = DRAW[id](rect, seededRandom(SET[id].seed + seed), colors);
  return (
    `<clipPath id="fx-clip"><rect x="${round(rect.x)}" y="${round(rect.y)}" width="${round(rect.width)}" height="${round(rect.height)}"/></clipPath>` +
    `<g clip-path="url(#fx-clip)">${shapes}</g>`
  );
}
