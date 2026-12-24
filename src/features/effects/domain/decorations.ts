import { EFFECT_UNITS, effectBox, round, seededRandom } from "./effectSvg";
import {
  DECORATION_CONTROLS,
  DECORATION_SETTINGS as SET,
  type AreaSettings,
  type DotSettings,
  type LightPlace,
  type LightStringSettings,
  type Range,
  type ScatterSettings,
} from "./effectSettings";
import type {
  DecorationArea,
  DecorationColors,
  DecorationId,
  DecorationLook,
  EffectRect,
} from "./types";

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

/** A generator of its own, so one layer's length never changes the next. */
function branch(random: Random): Random {
  return seededRandom(1 + Math.floor(random() * 2147483645));
}

/**
 * Moves a piece by up to `move` in each direction and grows or shrinks it by
 * up to `grow`, then hands it back.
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

/** The rectangles that make up an area. */
function areaRects(rect: EffectRect, { place, depth }: AreaSettings): EffectRect[] {
  const { x, y, width, height } = rect;
  const reach = Math.min(width, height) * depth;
  if (place === "top") return [{ x, y, width, height: Math.min(height, reach) }];
  const edge = Math.min(reach, width / 2, height / 2);
  if (place === "all" || edge * 2 >= Math.min(width, height)) return [rect];
  return [
    { x, y, width, height: edge },
    { x, y: y + height - edge, width, height: edge },
    { x, y: y + edge, width: edge, height: height - edge * 2 },
    { x: x + width - edge, y: y + edge, width: edge, height: height - edge * 2 },
  ];
}

const sizeOf = (rect: EffectRect) => rect.width * rect.height;

/** Space between two pieces, edge to edge (negative when they overlap). */
function gap(a: Piece, b: Piece): number {
  return Math.hypot(a.x - b.x, a.y - b.y) - a.size - b.size;
}

/** Whether a piece reaches into a rectangle. */
function touches({ x, y, size }: Piece, rect: EffectRect): boolean {
  const dx = Math.max(rect.x - x, 0, x - rect.x - rect.width);
  const dy = Math.max(rect.y - y, 0, y - rect.y - rect.height);
  return Math.hypot(dx, dy) < size;
}

/**
 * The one way loose pieces are placed. Each piece takes, out of a few random
 * spots, the one farthest from the pieces before it, so they never bunch up:
 * more pieces simply sit closer together. A higher density only adds pieces
 * and a new size range only resizes them; one that would touch another piece
 * (or one in `taken`) or a spot that stays free is left out.
 */
function scatter(
  rect: DecorationArea,
  random: Random,
  spec: ScatterSettings,
  look: DecorationLook,
  taken: Piece[] = [],
): Piece[] {
  const rects = areaRects(rect, spec.area);
  const area = rects.reduce((sum, part) => sum + sizeOf(part), 0);
  const count = Math.round((between(random, spec.count) * look.density * area) / DESIGN_AREA);
  // Distances wrap around the edges, or pieces would collect there.
  const wrap = (distance: number, length: number) => Math.min(distance, length - distance);
  const spots: { x: number; y: number }[] = [];
  const pieces: Piece[] = [];
  for (let index = 0; index < count; index += 1) {
    let best = { x: rect.x, y: rect.y };
    let bestDistance = -1;
    for (let attempt = 0; attempt < SET.spreadTries; attempt += 1) {
      let at = random() * area;
      const part = rects.find((candidate) => (at -= sizeOf(candidate)) < 0) ?? rects[0];
      const x = part.x + random() * part.width;
      const y = part.y + random() * part.height;
      let nearest = Infinity;
      for (const spot of spots) {
        const dx = wrap(Math.abs(spot.x - x), rect.width);
        const dy = wrap(Math.abs(spot.y - y), rect.height);
        nearest = Math.min(nearest, dx * dx + dy * dy);
      }
      if (nearest > bestDistance) [best, bestDistance] = [{ x, y }, nearest];
    }
    spots.push(best);
    const piece = { ...best, size: spec.size * U * between(random, look.size) };
    const fits =
      [...taken, ...pieces].every((other) => gap(piece, other) >= 0) &&
      !rect.keepFree?.some((spot) => touches(piece, spot));
    if (fits) pieces.push(piece);
  }
  return pieces;
}

/** Round dots spread over an area (snow, frost). */
function dots(
  rect: DecorationArea,
  random: Random,
  spec: DotSettings,
  colors: DecorationColors,
  look: DecorationLook,
  taken?: Piece[],
): string {
  const shade = branch(random);
  return scatter(rect, random, spec, look, taken)
    .map(({ x, y, size }) => {
      const alpha = Math.round(between(shade, spec.opacity) * 100) / 100;
      return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(size)}" fill="${colors[spec.color]}" opacity="${alpha}"/>`;
    })
    .join("");
}

/** Six arms with two small branches each. Size in effect units. */
function snowflake(x: number, y: number, size: number, stroke: number, color: string): string {
  const twig = SET.snowflakes.branch;
  let d = "";
  for (let arm = 0; arm < 6; arm += 1) {
    const angle = (arm * Math.PI) / 3;
    const endX = x + Math.cos(angle) * size;
    const endY = y + Math.sin(angle) * size;
    const midX = x + Math.cos(angle) * size * twig.at;
    const midY = y + Math.sin(angle) * size * twig.at;
    d += `M${round(x)},${round(y)}L${round(endX)},${round(endY)}`;
    for (const turn of [twig.turn, -twig.turn]) {
      const length = size * twig.length;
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

type Draw = (rect: DecorationArea, random: Random, colors: DecorationColors, look: DecorationLook) => string;

const snow: Draw = (rect, random, colors, look) => dots(rect, random, SET.snow.dots, colors, look);

const snowflakes: Draw = (rect, random, colors, look) => {
  const spec = SET.snowflakes;
  const [flakeRandom, dotRandom] = [branch(random), branch(random)];
  const flakes = scatter(rect, flakeRandom, spec.flakes, look);
  return (
    flakes
      .map(({ x, y, size }) => snowflake(x, y, size, size * spec.stroke, colors.snow))
      .join("") + dots(rect, dotRandom, spec.dots, colors, look, flakes)
  );
};

/** A layer of snow along the top edge with pointed icicles hanging from it. */
function snowCap(
  rect: DecorationArea,
  random: Random,
  colors: DecorationColors,
  look: DecorationLook,
): string {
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
    dots(rect, random, spec.dots, colors, look) +
    `<path d="${snowLayer}${icicles}" fill="none" stroke="${colors.ink}" stroke-opacity="${spec.edge.opacity}" stroke-width="${round(spec.edge.width * U)}" stroke-linejoin="round"/>` +
    `<path d="${icicles}" fill="${shine}"/>` +
    `<path d="${shade}" fill="${colors.ink}" opacity="${ice.shade}"/>` +
    `<path d="${snowLayer}" fill="${shine}"/>`
  );
}

/** Baubles on threads of different lengths, hanging from the top edge. */
const baubles: Draw = (rect, random, colors, look) => {
  const spec = SET.baubles;
  const { x, y, width } = rect;
  const shades = [colors.accent, colors.ink];
  const perWidth = (between(random, spec.count) * width) / (SET.designWidth * U);
  const count = Math.max(1, Math.round(perWidth * look.density));
  const slot = width / count;
  const drop = SET.baubles.cap.gap * U;
  const placed: (Piece & { color: string })[] = [];
  for (let index = 0; index < count; index += 1) {
    const at = x + slot * (index + 0.5 + (random() - 0.5) * spec.jitter);
    const size = spec.size * U * between(random, look.size);
    // Of a few thread lengths, the one that keeps most distance.
    let best: Piece | null = null;
    let bestGap = -Infinity;
    for (let attempt = 0; attempt < SET.spreadTries; attempt += 1) {
      const piece = { x: at, y: y + between(random, spec.length) * U + drop + size, size };
      const nearest = Math.min(...placed.slice(-SET.spreadTries).map((other) => gap(piece, other)), width);
      if (nearest > bestGap) [best, bestGap] = [piece, nearest];
    }
    if (best && bestGap >= 0) placed.push({ ...best, color: shades[index % shades.length] });
  }
  // Longest thread first, so no thread crosses a bauble in front of it.
  return placed
    .sort((a, b) => b.y - a.y)
    .map(({ x: at, y: center, size, color }) => {
      const end = center - size - drop;
      return (
        `<line x1="${round(at)}" y1="${round(y)}" x2="${round(at)}" y2="${round(end)}" stroke="${colors.ink}" stroke-width="${round(spec.thread.width * U)}" opacity="${spec.thread.opacity}"/>` +
        `<rect x="${round(at - (spec.cap.width / 2) * U)}" y="${round(end - U)}" width="${round(spec.cap.width * U)}" height="${round(spec.cap.height * U)}" fill="${colors.ink}"/>` +
        `<circle cx="${round(at)}" cy="${round(center)}" r="${round(size)}" fill="${color}"/>` +
        `<circle cx="${round(at - size * spec.shine.x)}" cy="${round(center - size * spec.shine.y)}" r="${round(size * spec.shine.size)}" fill="${SET.colors.shine}" opacity="${spec.shine.opacity}"/>`
      );
    })
    .join("");
};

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

/**
 * A string of colored bulbs in swags, `edge` units away from the sides of
 * `rect`: along the top or all the way around.
 */
function lightString(
  rect: EffectRect,
  random: Random,
  colors: DecorationColors,
  { swagWidth, minSwags, sag: baseSag }: LightStringSettings,
  edge: number,
): string {
  const spec = SET.lights;
  const palette = SET.colors.bulbs;
  let wire = "";
  let bulbs = "";
  let bulbIndex = Math.floor(random() * palette.length);
  for (const { from, to, hang } of lightSides(rect, edge, spec.place)) {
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

const lights: Draw = (rect, random, colors) => {
  const string = SET.lights.strings[SET.lights.place];
  return lightString(rect, random, colors, string, string.edge * U);
};

/** Whether the lights run along the border itself instead of inside it. */
export function lightsOnBorder(id: DecorationId, inset: number): boolean {
  return id === "lights" && SET.lights.place === "around" && inset > 0;
}

/** The light string in the middle of the border band, drawn on top of it. */
export function buildBorderLights(
  aspect: number,
  inset: number,
  colors: DecorationColors,
  seed: number,
): string {
  const spec = SET.lights;
  const string = spec.strings.around;
  const middle = (inset * EFFECT_UNITS) / 2;
  const edge = middle - (spec.bulbDrop + string.sag / 2) * U;
  return lightString({ x: 0, y: 0, ...effectBox(aspect) }, seededRandom(spec.seed + seed), colors, string, edge);
}

/** Twinkles spread over the map, some of them faint. */
const sparkles: Draw = (rect, random, colors, look) => {
  const spec = SET.sparkles;
  const faintRandom = branch(random);
  let d = "";
  let faint = "";
  for (const { x, y, size } of scatter(rect, random, spec.pieces, look)) {
    if (faintRandom() < spec.faintShare) faint += sparkle(x, y, size);
    else d += sparkle(x, y, size);
  }
  return `<path d="${d}" fill="${colors.ink}"/><path d="${faint}" fill="${colors.ink}" opacity="${spec.faintOpacity}"/>`;
};

const DRAW: Record<Exclude<DecorationId, "none">, Draw> = {
  snow,
  snowflakes,
  snowCap,
  baubles,
  lights,
  sparkles,
};

/** Whether the density and size sliders change this decoration. */
export function hasDecorationControls(id: DecorationId): boolean {
  return DECORATION_CONTROLS.decorations.includes(id);
}

/** Radius of a decoration's main pieces at 100%, in design units. */
const PIECE_SIZE: Partial<Record<DecorationId, number>> = {
  snow: SET.snow.dots.size,
  snowflakes: SET.snowflakes.flakes.size,
  baubles: SET.baubles.size,
  sparkles: SET.sparkles.pieces.size,
};

/** Width of a main piece at 100%, as a share of the poster's shorter side. */
export function pieceDiameter(id: DecorationId): number {
  return ((PIECE_SIZE[id] ?? 0) * 2) / SET.designWidth;
}

/** Slider values in percent as factors; unreadable ones fall back to the default. */
export function decorationLook(density: number, sizeMin: number, sizeMax: number): DecorationLook {
  const factor = (value: number, limits: { min: number; max: number }, fallback: number) =>
    Math.min(limits.max, Math.max(limits.min, Number.isFinite(value) ? value : fallback)) / 100;
  const { density: d, size: s } = DECORATION_CONTROLS;
  const small = factor(sizeMin, s, s.default[0]);
  return {
    density: factor(density, d, d.default),
    size: [small, Math.max(small, factor(sizeMax, s, s.default[1]))],
  };
}

/**
 * The corners the credits sit in, `marginX` and `marginY` (shares of the width
 * and height) away from the poster edges; none when the setting is off.
 */
export function creditSpots(aspect: number, marginX: number, marginY: number): EffectRect[] {
  const { keepFree, width, height, gap: space } = SET.credits;
  if (!keepFree) return [];
  const box = effectBox(aspect);
  const spot = { width: (width + space * 2) * U, height: (height + space * 2) * U };
  const y = box.height * (1 - marginY) - (height + space) * U;
  return [
    { x: box.width * marginX - space * U, y, ...spot },
    { x: box.width * (1 - marginX) - (width + space) * U, y, ...spot },
  ];
}

const DEFAULT_LOOK = decorationLook(
  DECORATION_CONTROLS.density.default,
  ...DECORATION_CONTROLS.size.default,
);

/**
 * Shapes for a decoration, in effect units, clipped to `rect` (the area
 * inside the border). "none" draws nothing. A new `seed` shuffles where the
 * pieces sit and how big they are; each decoration adds its own base seed.
 * `look` holds the density and the size range where the decoration has them.
 */
export function buildDecoration(
  id: DecorationId,
  rect: DecorationArea,
  colors: DecorationColors,
  seed = 0,
  look = DEFAULT_LOOK,
): string {
  if (id === "none" || !DRAW[id] || rect.width <= 0 || rect.height <= 0) return "";
  const shapes = DRAW[id](
    rect,
    seededRandom(SET[id].seed + seed),
    colors,
    hasDecorationControls(id) ? look : DEFAULT_LOOK,
  );
  return (
    `<clipPath id="fx-clip"><rect x="${round(rect.x)}" y="${round(rect.y)}" width="${round(rect.width)}" height="${round(rect.height)}"/></clipPath>` +
    `<g clip-path="url(#fx-clip)">${shapes}</g>`
  );
}
