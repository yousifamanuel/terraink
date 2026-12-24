import { describe, expect, test } from "bun:test";
import { buildBorderFill } from "@/features/effects/domain/borderFills";
import { buildDecoration } from "@/features/effects/domain/decorations";
import { effectBox, effectSvgDocument, innerRect } from "@/features/effects/domain/effectSvg";
import { borderFillColors } from "@/features/effects/domain/posterEffects";
import type { ResolvedTheme } from "@/features/theme/domain/types";
import { DECORATIONS } from "@/features/effects/domain/types";

const colors = { snow: "#FFFFFF", ink: "#F2F6FB", accent: "#C8202F" };
const portrait = 3 / 4;

describe("poster effects", () => {
  test("the shorter side is 1000 units", () => {
    expect(effectBox(portrait)).toEqual({ width: 1000, height: 1000 / portrait });
    expect(effectBox(2)).toEqual({ width: 2000, height: 1000 });
  });

  test("decorations stay inside the border", () => {
    const rect = innerRect(portrait, 0.04);
    expect(rect).toEqual({ x: 40, y: 40, width: 920, height: 1000 / portrait - 80 });
    const svg = buildDecoration("snow", rect, colors);
    expect(svg).toContain('<rect x="40" y="40" width="920"');
  });

  test("every decoration draws something, the same way each time", () => {
    const rect = innerRect(portrait, 0);
    for (const id of DECORATIONS.filter((id) => id !== "none")) {
      const first = buildDecoration(id, rect, colors);
      expect(first.length).toBeGreaterThan(200);
      expect(buildDecoration(id, rect, colors)).toBe(first);
      expect(first).not.toContain("NaN");
    }
    expect(buildDecoration("none", rect, colors)).toBe("");
  });

  test("a new shuffle seed moves every decoration, the same seed repeats it", () => {
    const rect = innerRect(portrait, 0);
    for (const id of DECORATIONS.filter((id) => id !== "none")) {
      const shuffled = buildDecoration(id, rect, colors, 4242);
      expect(shuffled).not.toBe(buildDecoration(id, rect, colors));
      expect(buildDecoration(id, rect, colors, 4242)).toBe(shuffled);
    }
  });

  test("border patterns need a border and a pattern", () => {
    const fill = { base: "#FFFFFF", pattern: "#C8202F" };
    expect(buildBorderFill("plain", portrait, 0.04, fill)).toBe("");
    expect(buildBorderFill("candyStripes", portrait, 0, fill)).toBe("");
    expect(buildBorderFill("candyStripes", portrait, 0.04, fill)).toContain("fx-stripes");
    // A wider border shows more of each stripe, not wider stripes.
    const pattern = (inset: number) =>
      buildBorderFill("candyStripes", portrait, inset, fill).split("</defs>")[0];
    expect(pattern(0.12)).toBe(pattern(0.04));
    expect(buildBorderFill("icing", portrait, 0.04, fill)).toContain("<circle");
  });

  test("a pattern stays visible when border and line have one color", () => {
    const theme = (border: string, borderLine: string) =>
      ({ ui: { bg: "#FFFFFF", text: "#000000", border, borderLine } }) as ResolvedTheme;
    expect(borderFillColors(theme("#FFFFFF", "#D0121F")).pattern).toBe("#D0121F");
    expect(borderFillColors(theme("#D0121F", "#d0121f"))).toEqual({
      base: "#D0121F",
      pattern: "#FFFFFF",
    });
  });

  test("an export document carries its pixel size", () => {
    const svg = effectSvgDocument("<g/>", portrait, { width: 3000, height: 4000 });
    expect(svg).toContain('width="3000" height="4000"');
    expect(effectSvgDocument("", portrait)).toBe("");
  });
});
