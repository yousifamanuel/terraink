import settings from "@/data/effects.json";
import type { DecorationColors } from "./types";

/** Smallest and largest value; a number is picked in between. */
export type Range = [min: number, max: number];

/** Light strings hang along the top edge or run around the whole map. */
export type LightPlace = "top" | "around";

/** Round dots at random spots. Count per design poster, radius in design units. */
export interface DotSettings {
  count: Range;
  radius: Range;
  opacity: Range;
  color: keyof DecorationColors;
}

/** Where a piece sits (shares of the inner area) and its size in design units. */
export interface PlacedPiece {
  x: number;
  y: number;
  size: number;
}

/**
 * Every number the decorations are drawn with. Sizes are in design units
 * (the decorations were designed on a designWidth × designHeight poster);
 * `move` and `grow` set how far the shuffle may change a piece.
 */
export interface DecorationSettings {
  designWidth: number;
  designHeight: number;
  colors: { shine: string; bulbs: string[] };
  snow: { seed: number; dots: DotSettings };
  snowflakes: {
    seed: number;
    move: number;
    grow: number;
    /** Line width as a share of the flake's size. */
    stroke: number;
    /** Side branches: where on the arm, how long, and their angle (radians). */
    branch: { at: number; length: number; turn: number };
    flakes: PlacedPiece[];
    dots: DotSettings;
  };
  snowCap: {
    seed: number;
    wave: number;
    depth: number;
    dip: Range;
    curve: number;
    edge: { width: number; opacity: number };
    drops: { perPoster: number; min: number; margin: number; y: Range; width: number; length: Range };
    dots: DotSettings;
  };
  baubles: {
    seed: number;
    move: number;
    grow: number;
    minThread: number;
    thread: { width: number; opacity: number };
    cap: { width: number; height: number; gap: number };
    /** Highlight: offset and size as shares of the radius. */
    shine: { x: number; y: number; size: number; opacity: number };
    /** `at`: share of the width; thread length and radius in design units. */
    items: { at: number; thread: number; radius: number }[];
  };
  lights: {
    seed: number;
    /** Where the string hangs; `strings` holds the shape for each place. */
    place: LightPlace;
    /** Swag length and depth, and how far the wire sits from the edge. */
    strings: Record<LightPlace, { swagWidth: number; minSwags: number; sag: number; edge: number }>;
    sagGrow: number;
    bulbSpacing: number;
    minBulbs: number;
    bulbDrop: number;
    move: number;
    grow: number;
    bulb: { width: number; height: number };
    glow: { radius: number; opacity: number; blur: number };
    wire: { width: number; opacity: number };
  };
  sparkles: {
    seed: number;
    count: Range;
    /** Share of the map height (from the top) the sparkles may use. */
    area: number;
    size: Range;
    faintShare: number;
    faintOpacity: number;
  };
}

export interface BorderFillSettings {
  /** Stripe repeat in effect units, whatever the border width, and the angle in degrees. */
  candyStripes: { period: number; angle: number };
  /** Dot radius as a share of the border width, and the gap as a share of the diameter. */
  icing: { radius: number; spacing: number };
}

export const DECORATION_SETTINGS = settings.decorations as DecorationSettings;
export const BORDER_FILL_SETTINGS = settings.borderFills as BorderFillSettings;
