import { describe, expect, test } from "bun:test";
import {
  SIDEBAR_AD_FRAME_PX as FRAME,
  pickSidebarAd,
  pickSidebarAdHeight,
} from "@/features/ads/domain/adSizes";

describe("sidebar ads", () => {
  test("the height is dynamic only when a tall ad fits", () => {
    expect(pickSidebarAd(600 + FRAME)).toBe("dynamic");
    expect(pickSidebarAd(600 + FRAME - 1)).toBe(250);
  });

  test("a set height is the largest common one that fits", () => {
    const heights = [600, 250, 200, 100].flatMap((height) => [
      pickSidebarAdHeight(height + FRAME),
      pickSidebarAdHeight(height + FRAME - 1),
    ]);
    expect(heights).toEqual([600, 250, 250, 200, 200, 100, 100, null]);
  });
});
