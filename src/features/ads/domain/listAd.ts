export type ListAdKind = "infeed" | "feed";

export interface ListAdUnit {
  slot: string;
  /** Only in-feed units have one, and need it. */
  layoutKey?: string;
}

/**
 * Picks the in-feed or the display unit for a list, each half of the time.
 * `draw` is a random number from 0 to 1. When only one is set up, it is that one.
 */
export function pickListAd(
  units: Record<ListAdKind, ListAdUnit>,
  draw: number,
): ListAdKind {
  const hasInfeed = Boolean(units.infeed.slot && units.infeed.layoutKey);
  const hasFeed = Boolean(units.feed.slot);
  if (hasInfeed !== hasFeed) return hasInfeed ? "infeed" : "feed";
  return draw < 0.5 ? "infeed" : "feed";
}

/** The ad in a list of cards comes after this many. */
const CARDS_BEFORE_AD = 2;

/** CSS order of the ad in a list of cards. */
export const LIST_AD_ORDER = 1;

/** CSS order of a card in a list with an ad. */
export function orderAroundAd(cardIndex: number): number {
  return cardIndex < CARDS_BEFORE_AD ? LIST_AD_ORDER - 1 : LIST_AD_ORDER + 1;
}
