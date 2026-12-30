import { expect, test } from "bun:test";
import { LIST_AD_ORDER, orderAroundAd } from "@/features/ads/domain/listAd";

test("the ad comes after the second card", () => {
  const before = [0, 1, 2, 3].map((card) => orderAroundAd(card) < LIST_AD_ORDER);
  expect(before).toEqual([true, true, false, false]);
});
