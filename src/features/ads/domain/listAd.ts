/** The lists that carry an ad. */
export type AdList = "theme" | "layout";

/** Names of the units, shown on the dev server's placeholders. */
export const LIST_AD_NAMES: Record<AdList, { desktop: string; mobile: string }> = {
  theme: { desktop: "Theme Desktop", mobile: "Theme Mobile" },
  layout: { desktop: "Layout Desktop", mobile: "Layout Mobile" },
};

/** The ad in a list of cards comes after this many. */
const CARDS_BEFORE_AD = 2;

/** CSS order of the ad in a list of cards. */
export const LIST_AD_ORDER = 1;

/** CSS order of a card in a list with an ad. */
export function orderAroundAd(cardIndex: number): number {
  return cardIndex < CARDS_BEFORE_AD ? LIST_AD_ORDER - 1 : LIST_AD_ORDER + 1;
}
