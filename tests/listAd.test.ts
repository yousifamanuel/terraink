import { describe, expect, test } from "bun:test";
import {
  LIST_AD_ORDER,
  orderAroundAd,
  pickListAd,
} from "@/features/ads/domain/listAd";

const infeed = { slot: "1", layoutKey: "key" };
const feed = { slot: "2" };

describe("pickListAd", () => {
  test("splits the draw in half", () => {
    expect(pickListAd({ infeed, feed }, 0)).toBe("infeed");
    expect(pickListAd({ infeed, feed }, 0.49)).toBe("infeed");
    expect(pickListAd({ infeed, feed }, 0.5)).toBe("feed");
  });

  test("uses the only one that is set up", () => {
    expect(pickListAd({ infeed, feed: { slot: "" } }, 0.9)).toBe("infeed");
    expect(pickListAd({ infeed: { slot: "1" }, feed }, 0.1)).toBe("feed");
  });
});

test("the ad comes after the second card", () => {
  const before = [0, 1, 2, 3].map((card) => orderAroundAd(card) < LIST_AD_ORDER);
  expect(before).toEqual([true, true, false, false]);
});
