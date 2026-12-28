/** Desktop ads have a set width, so none grows over the map. */
export const SIDEBAR_AD_WIDTH_PX = 320;
export const MEDIUM_AD_WIDTH_PX = 300;

export const MEDIUM_AD_HEIGHT_PX = 250;
export const SMALL_AD_HEIGHT_PX = 100;
/** Tallest ad that a dynamic unit usually loads. */
export const TALL_AD_HEIGHT_PX = 600;

/** Height of the frame and label around a sidebar ad (see `styles/ads.css`). */
export const SIDEBAR_AD_FRAME_PX = 42;
/** Space between two sidebar ads. */
export const SIDEBAR_AD_GAP_PX = 10;

/** Common ad heights that fit the sidebar's width, tallest first. */
const SIDEBAR_AD_HEIGHTS_PX = [
  TALL_AD_HEIGHT_PX,
  MEDIUM_AD_HEIGHT_PX,
  200,
  SMALL_AD_HEIGHT_PX,
];

const fits = (adHeight: number, room: number) =>
  adHeight + SIDEBAR_AD_FRAME_PX <= room;

/** The tallest common ad height that fits, or none. */
export function pickSidebarAd(room: number): number | null {
  return SIDEBAR_AD_HEIGHTS_PX.find((height) => fits(height, room)) ?? null;
}

/**
 * The first sidebar ad: "dynamic" (the ad network picks the size) when even a
 * tall one fits, else the tallest common height.
 */
export function pickFirstSidebarAd(room: number): number | "dynamic" | null {
  return fits(TALL_AD_HEIGHT_PX, room) ? "dynamic" : pickSidebarAd(room);
}
