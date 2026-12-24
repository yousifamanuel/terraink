import settings from "@/data/effects.json";
import type { DecorationColors, DecorationId } from "./types";

/** Smallest and largest value; a number is picked in between. */
export type Range = [min: number, max: number];

/** Light strings hang along the top edge or run around the whole map. */
export type LightPlace = "top" | "around";

export interface LightStringSettings {
  swagWidth: number;
  minSwags: number;
  sag: number;
  /** Distance from the edge; on a border the string sits in its middle. */
  edge: number;
}

/** Where pieces may sit: anywhere, or only near the top or near the edges. */
export interface AreaSettings {
  place: "all" | "top" | "around";
  /** How far "top" and "around" reach in (share of the shorter side). */
  depth: number;
}

/** Pieces spread over an area: how many per design poster, and their size. */
export interface ScatterSettings {
  count: Range;
  /** Size at 100% in design units; the size slider sets the range around it. */
  size: number;
  area: AreaSettings;
}

export interface DotSettings extends ScatterSettings {
  opacity: Range;
  color: keyof DecorationColors;
}

/** Limits and start value of a slider, in percent. */
interface SliderSettings<T> {
  min: number;
  max: number;
  step: number;
  default: T;
}

/** The sliders for a decoration, and the decorations that have them. */
export interface DecorationControlSettings {
  decorations: DecorationId[];
  density: SliderSettings<number>;
  size: SliderSettings<Range>;
}

/**
 * Every number the decorations are drawn with. Sizes are in design units
 * (the decorations were designed on a designWidth × designHeight poster).
 */
export interface DecorationSettings {
  designWidth: number;
  designHeight: number;
  colors: { shine: string; bulbs: string[] };
  /** Spots tried per piece; the one farthest from its neighbors wins. */
  spreadTries: number;
  /** Space for one credit line in a bottom corner that loose pieces stay out of. */
  credits: { keepFree: boolean; width: number; height: number; gap: number };
  snow: { seed: number; dots: DotSettings };
  snowflakes: {
    seed: number;
    /** Line width as a share of the flake's size. */
    stroke: number;
    /** Side branches: where on the arm, how long, and their angle (radians). */
    branch: { at: number; length: number; turn: number };
    flakes: ScatterSettings;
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
    /** Baubles per design poster width, and their radius at 100%. */
    count: Range;
    size: number;
    /** Thread length. */
    length: Range;
    /** How far a bauble may leave its even spot (share of the spacing). */
    jitter: number;
    thread: { width: number; opacity: number };
    cap: { width: number; height: number; gap: number };
    /** Highlight: offset and size as shares of the radius. */
    shine: { x: number; y: number; size: number; opacity: number };
  };
  lights: {
    seed: number;
    /** Where the string hangs; `strings` holds the shape for each place. */
    place: LightPlace;
    strings: Record<LightPlace, LightStringSettings>;
    /** How far a swag may hang lower or higher. */
    sagGrow: number;
    bulbSpacing: number;
    minBulbs: number;
    bulbDrop: number;
    /** How far the shuffle may move and resize a bulb. */
    move: number;
    grow: number;
    bulb: { width: number; height: number };
    glow: { radius: number; opacity: number; blur: number };
    wire: { width: number; opacity: number };
  };
  sparkles: {
    seed: number;
    pieces: ScatterSettings;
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

export const DECORATION_CONTROLS = settings.controls as DecorationControlSettings;
export const DECORATION_SETTINGS = settings.decorations as DecorationSettings;
export const BORDER_FILL_SETTINGS = settings.borderFills as BorderFillSettings;
