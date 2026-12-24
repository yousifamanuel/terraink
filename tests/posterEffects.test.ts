import { describe, expect, test } from "bun:test";
import { buildBorderFill } from "@/features/effects/domain/borderFills";
import {
  buildBorderLights,
  buildDecoration,
  creditSpots,
  decorationLook,
  lightsOnBorder,
} from "@/features/effects/domain/decorations";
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

  const circles = (svg: string) =>
    [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map((match) =>
      match.slice(1).map(Number),
    );

  test("density adds pieces, the size range sets how big they are", () => {
    const rect = innerRect(portrait, 0);
    const snow = (density: number, min: number, max: number) =>
      circles(buildDecoration("snow", rect, colors, 0, decorationLook(density, min, max)));
    const few = snow(50, 50, 50);
    const many = snow(200, 50, 50);
    expect(many.length).toBeGreaterThan(few.length * 3);
    // The pieces already there stay where they are.
    expect(many.slice(0, 5)).toEqual(few.slice(0, 5));
    expect(new Set(few.map(([, , r]) => r)).size).toBe(1);
    const sizes = snow(100, 50, 200).map(([, , r]) => r);
    expect(Math.max(...sizes)).toBeGreaterThan(Math.min(...sizes) * 2);
  });

  test("pieces never overlap, even many large ones", () => {
    const dots = circles(
      buildDecoration("snow", innerRect(portrait, 0), colors, 7, decorationLook(300, 300, 300)),
    );
    for (const [index, [x, y, r]] of dots.entries()) {
      for (const [ox, oy, or] of dots.slice(index + 1)) {
        expect(Math.hypot(x - ox, y - oy)).toBeGreaterThan(r + or - 0.3);
      }
    }
  });

  test("loose pieces stay off the credits", () => {
    const keepFree = creditSpots(portrait, 0.032, 0.032);
    expect(keepFree.length).toBe(2);
    const draw = (free: typeof keepFree) =>
      circles(
        buildDecoration(
          "snow",
          { ...innerRect(portrait, 0), keepFree: free },
          colors,
          7,
          decorationLook(300, 100, 300),
        ),
      );
    const covers = ([x, y, r]: number[]) =>
      keepFree.some(
        (spot) =>
          x + r > spot.x + 1 && x - r < spot.x + spot.width - 1 &&
          y > spot.y && y < spot.y + spot.height,
      );
    expect(draw([]).some(covers)).toBe(true);
    expect(draw(keepFree).some(covers)).toBe(false);
  });

  test("slider values outside the limits are pulled back in", () => {
    expect(decorationLook(NaN, NaN, NaN)).toEqual(decorationLook(100, 50, 150));
    const look = decorationLook(9999, 200, 100);
    expect(look.density).toBe(3);
    expect(look.size).toEqual([2, 2]);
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

  test("with a border the lights hang in the middle of its band", () => {
    expect(lightsOnBorder("lights", 0)).toBe(false);
    expect(lightsOnBorder("snow", 0.05)).toBe(false);
    expect(lightsOnBorder("lights", 0.05)).toBe(true);
    const height = effectBox(portrait).height;
    for (const [, x, y] of buildBorderLights(portrait, 0.05, colors, 0).matchAll(
      /<ellipse cx="([\d.]+)" cy="([\d.]+)"/g,
    )) {
      const toEdge = Math.min(Number(x), 1000 - Number(x), Number(y), height - Number(y));
      expect(toEdge).toBeGreaterThan(5);
      expect(toEdge).toBeLessThan(45);
    }
  });

  test("an export document carries its pixel size", () => {
    const svg = effectSvgDocument("<g/>", portrait, { width: 3000, height: 4000 });
    expect(svg).toContain('width="3000" height="4000"');
    expect(effectSvgDocument("", portrait)).toBe("");
  });
});
