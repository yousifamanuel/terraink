export const DEFAULT_MARKER_SIZE = 36;
export const MIN_MARKER_SIZE = 15;
export const MAX_MARKER_SIZE = 300;

/**
 * Colored SVG icons: parts the file draws see-through (a shaded side at 60%
 * opacity) are filled with a darker shade of the marker color, so the map
 * doesn't show through. Opacity is boosted by this factor (0.55 → solid)...
 */
export const MARKER_SHADE_OPACITY_BOOST = 1.8;
/** ...and the fill beneath is the marker color at this brightness. */
export const MARKER_SHADE_DARKEN = 0.55;
