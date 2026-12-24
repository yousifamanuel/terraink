import { EFFECT_UNITS, round, seededRandom } from "./effectSvg";
import { DECORATION_SETTINGS as SET, type DotSettings, type LightPlace, type Range } from "./effectSettings";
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

/** A layer of snow along the top edge with pointed icicles hanging from it. */
function snowCap(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const spec = SET.snowCap;
  const { x, y, width } = rect;
  // Soft, low mounds: a curve through the middles between uneven points.
  const steps = Math.max(2, Math.round(width / (spec.wave * U)));
  const edge = Array.from({ length: steps + 1 }, (_, index) => [
    x + width - (width * index) / steps,
    y + between(random, spec.depth) * U,
  ]);
  let snowLayer = `M${round(x)},${round(y)}H${round(x + width)}V${round(edge[0][1])}`;
  for (let index = 1; index < steps; index += 1) {
    const [px, py] = edge[index];
    const [nx, ny] = edge[index + 1];
    const last = index === steps - 1;
    snowLayer += `Q${round(px)},${round(py)} ${round(last ? nx : (px + nx) / 2)},${round(last ? ny : (py + ny) / 2)}`;
  }
  snowLayer += "Z";

  const ice = spec.icicles;
  const count = Math.max(ice.min, Math.round((ice.perPoster * width) / (SET.designWidth * U)));
  const slot = width / count;
  // Icicles start inside the snow, so none hangs free below it.
  const root = y + spec.depth[0] * ice.root * U;
  let icicles = "";
  let shade = "";
  for (let index = 0; index < count; index += 1) {
    const at = x + slot * (index + 0.5 + (random() - 0.5) * ice.jitter);
    // Mostly short ones with a few long ones in between.
    const length = between(() => random() ** ice.shortBias, ice.length) * U;
    const half = (between(random, ice.width) * U) / 2;
    const bottom = y + spec.depth[1] * U + length;
    const belly = round(root + (bottom - root) * ice.belly);
    const tip = `${round(at)},${round(bottom)}`;
    const left = `${round(at - half * ice.taper)},${belly}`;
    const right = `${round(at + half * ice.taper)},${belly}`;
    const topRight = `${round(at + half)},${round(root)}`;
    icicles += `M${topRight}Q${right} ${tip}Q${left} ${round(at - half)},${round(root)}Z`;
    // A thin dark side, widest in the middle.
    shade += `M${topRight}Q${right} ${tip}Q${round(at)},${belly} ${topRight}Z`;
  }
  // Always the shine color, with a faint edge so it also shows on a light map.
  const { shine } = SET.colors;
  return (
    dots(rect, random, spec.dots, colors) +
    `<path d="${snowLayer}${icicles}" fill="none" stroke="${colors.ink}" stroke-opacity="${spec.edge.opacity}" stroke-width="${round(spec.edge.width * U)}" stroke-linejoin="round"/>` +
    `<path d="${icicles}" fill="${shine}"/>` +
    `<path d="${shade}" fill="${colors.ink}" opacity="${ice.shade}"/>` +
    `<path d="${snowLayer}" fill="${shine}"/>`
  );
}

/** Baubles on threads of different lengths, hanging from the top edge. */
function baubles(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const spec = SET.baubles;
  const { x, y, width } = rect;
  const shades = [colors.accent, colors.ink];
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

/** One side a light string runs along, and the direction its swags hang in. */
interface LightSide {
  from: [number, number];
  to: [number, number];
  hang: [number, number];
}

/** The top edge, or all four sides with the swags hanging inward. */
function lightSides({ x, y, width, height }: EffectRect, edge: number, place: LightPlace): LightSide[] {
  const [left, right, top, bottom] = [x + edge, x + width - edge, y + edge, y + height - edge];
  if (place === "top") return [{ from: [x, top], to: [x + width, top], hang: [0, 1] }];
  return [
    { from: [left, top], to: [right, top], hang: [0, 1] },
    { from: [right, top], to: [right, bottom], hang: [-1, 0] },
    { from: [right, bottom], to: [left, bottom], hang: [0, -1] },
    { from: [left, bottom], to: [left, top], hang: [1, 0] },
  ];
}

/** A string of colored bulbs in swags, along the top or around the map. */
function lights(rect: EffectRect, random: Random, colors: DecorationColors): string {
  const spec = SET.lights;
  const { swagWidth, minSwags, sag: baseSag, edge } = spec.strings[spec.place];
  const palette = SET.colors.bulbs;
  let wire = "";
  let bulbs = "";
  let bulbIndex = Math.floor(random() * palette.length);
  for (const { from, to, hang } of lightSides(rect, edge * U, spec.place)) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const swags = Math.max(minSwags, Math.round(length / (swagWidth * U)));
    const span = length / swags;
    const along = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    /** The spot `distance` along the side and `depth` away from it. */
    const spot = (distance: number, depth: number) => [
      from[0] + along[0] * distance + hang[0] * depth,
      from[1] + along[1] * distance + hang[1] * depth,
    ];
    for (let swag = 0; swag < swags; swag += 1) {
      const start = swag * span;
      // Each swag hangs a little lower or higher.
      const sag = shuffle({ x: 0, y: 0, size: baseSag * U }, random, 0, spec.sagGrow).size;
      const [x0, y0] = spot(start, 0).map(round);
      const [cx, cy] = spot(start + span / 2, sag * 2).map(round);
      const [x1, y1] = spot(start + span, 0).map(round);
      wire += `M${x0},${y0}Q${cx},${cy} ${x1},${y1}`;
      const count = Math.max(spec.minBulbs, Math.round(span / (spec.bulbSpacing * U)));
      for (let index = 0; index < count; index += 1) {
        const t = (index + 0.5) / count;
        const [bx, by] = spot(start + span * t, 4 * t * (1 - t) * sag + spec.bulbDrop * U);
        const color = palette[bulbIndex % palette.length];
        bulbIndex += 1;
        const bulb = shuffle({ x: bx, y: by, size: U }, random, spec.move * U, spec.grow);
        // Bulbs point away from the wire.
        const [rx, ry] = hang[0] === 0 ? [spec.bulb.width, spec.bulb.height] : [spec.bulb.height, spec.bulb.width];
        bulbs +=
          `<circle cx="${round(bulb.x)}" cy="${round(bulb.y)}" r="${round(spec.glow.radius * bulb.size)}" fill="${color}" opacity="${spec.glow.opacity}" filter="url(#fx-glow)"/>` +
          `<ellipse cx="${round(bulb.x)}" cy="${round(bulb.y)}" rx="${round(rx * bulb.size)}" ry="${round(ry * bulb.size)}" fill="${color}"/>`;
      }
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
