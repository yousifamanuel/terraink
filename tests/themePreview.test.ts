import { describe, expect, test } from "bun:test";
import {
  pickPreviewColors,
  PREVIEW_COLOR_COUNT,
} from "../src/features/theme/domain/previewColors";
import { DISPLAY_PALETTE_KEYS } from "../src/features/theme/domain/types";

/** A palette in DISPLAY_PALETTE_KEYS order with only the given colors set. */
function paletteWith(
  colors: Partial<Record<(typeof DISPLAY_PALETTE_KEYS)[number], string>>,
) {
  return DISPLAY_PALETTE_KEYS.map((key) => colors[key] ?? "");
}

describe("pickPreviewColors", () => {
  test("runs dark to light, standout color second, skips look-alikes", () => {
    const colors = pickPreviewColors(
      paletteWith({
        "map.land": "#F3EBD3",
        "map.water": "#A4545A",
        "map.roads.major": "#3E332A",
        "map.parks": "#8E8378",
        "ui.text": "#3C2E26",
        "map.buildings": "#DCD1BA",
      }),
    );
    expect(colors[0]).toBe("#3E332A"); // darkest first
    expect(colors[1]).toBe("#A4545A"); // the red stands out
    expect(colors[colors.length - 1]).toBe("#F3EBD3"); // lightest last
    // The text is almost the same brown as the roads, so a different color wins.
    expect(colors).not.toContain("#3C2E26");
  });

  test("fills up with shades when a theme has few colors", () => {
    const colors = pickPreviewColors(
      paletteWith({
        "map.land": "#000000",
        "map.roads.major": "#FFFFFF",
        "map.roads.minor_mid": "#F4F4F4",
        "map.roads.minor_high": "#FAFAFA",
        "map.rail": "#EEEEEE",
      }),
    );
    expect(colors).toHaveLength(PREVIEW_COLOR_COUNT);
    expect(new Set(colors).size).toBe(PREVIEW_COLOR_COUNT);
  });
});
