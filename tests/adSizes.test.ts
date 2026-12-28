import { describe, expect, test } from "bun:test";
import {
  SIDEBAR_AD_FRAME_PX as FRAME,
  pickFirstSidebarAd,
  pickSidebarAd,
} from "@/features/ads/domain/adSizes";

describe("sidebar ads", () => {
  test("the first one is dynamic only when a tall ad fits", () => {
    expect(pickFirstSidebarAd(600 + FRAME)).toBe("dynamic");
    expect(pickFirstSidebarAd(600 + FRAME - 1)).toBe(250);
  });

  test("others get the largest common height that fits", () => {
    const heights = [600, 250, 200, 100].flatMap((height) => [
      pickSidebarAd(height + FRAME),
      pickSidebarAd(height + FRAME - 1),
    ]);
    expect(heights).toEqual([600, 250, 250, 200, 200, 100, 100, null]);
  });
});
