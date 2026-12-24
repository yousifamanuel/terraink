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
    /** Distance between the mounds, and how deep the snow lies. */
    wave: number;
    depth: Range;
    edge: { width: number; opacity: number };
    icicles: {
      perPoster: number;
      min: number;
      /** How far an icicle may leave its even spot (share of the spacing). */
      jitter: number;
      length: Range;
      width: Range;
      /** Above 1: more short icicles than long ones. */
      shortBias: number;
      /** Where it starts inside the snow (share of the depth). */
      root: number;
      /** Side curve: how far down it bends, and how wide it still is there. */
      belly: number;
      taper: number;
      /** Darkness of the side away from the light. */
      shade: number;
    };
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
  /**
   * Bump radius, the uncovered outer rim and how far the icing reaches past
   * the band as shares of the border width; the distance between bumps as a
   * share of their diameter.
   */
  icing: { radius: number; rim: number; overlap: number; spacing: number };
}

export const DECORATION_SETTINGS = settings.decorations as DecorationSettings;
export const BORDER_FILL_SETTINGS = settings.borderFills as BorderFillSettings;
