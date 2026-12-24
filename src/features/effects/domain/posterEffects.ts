import type { PosterStyleTemplate } from "@/features/poster/domain/posterStyleTemplates";
import { getThemeColorByPath } from "@/features/theme/domain/colorPaths";
import type { ResolvedTheme } from "@/features/theme/domain/types";
import { buildBorderFill } from "./borderFills";
import { buildBorderLights, buildDecoration, creditSpots, lightsOnBorder } from "./decorations";
import { effectSvgDocument, innerRect } from "./effectSvg";
import {
  decorationColors,
  type BorderFillColors,
  type BorderFillId,
  type DecorationId,
  type DecorationLook,
} from "./types";

/** What a poster needs to draw its effects; shared by preview and exports. */
export interface PosterEffectsInput {
  decoration: DecorationId;
  /** Shuffle seed for the decoration. */
  seed: number;
  /** Density and size range of its pieces. */
  look: DecorationLook;
  borderFill: BorderFillId;
  /** Border width as a share of the shorter side; 0 without a border. */
  inset: number;
  /** Distance of the credits from the edges (shares of width and height). */
  credits: { marginX: number; marginY: number };
  /** Poster width ÷ height. */
  aspect: number;
  theme: ResolvedTheme;
  borderColors: BorderFillColors;
  /** Export size in px; omitted for the preview (stretches to its box). */
  pixelSize?: { width: number; height: number };
}

/**
 * The pattern has the color of the border line. On a border of that same
 * color it would not show, so it takes the background color there.
 */
export function borderFillColors(theme: ResolvedTheme): BorderFillColors {
  const base = getThemeColorByPath(theme, "ui.border");
  const line = getThemeColorByPath(theme, "ui.borderLine");
  const isSame = base.toLowerCase() === line.toLowerCase();
  return { base, pattern: isSame ? getThemeColorByPath(theme, "ui.bg") : line };
}

/** Effects input for a poster template; the preview and exports share it. */
export function posterEffectsInput(
  template: PosterStyleTemplate,
  aspect: number,
  theme: ResolvedTheme,
  pixelSize?: { width: number; height: number },
): PosterEffectsInput {
  return {
    decoration: template.decoration,
    seed: template.decorationSeed,
    look: template.decorationLook,
    borderFill: template.frame.fill ?? "plain",
    inset: template.frame.type === "none" ? 0 : template.frame.inset,
    credits: {
      marginX: template.attribution.margin,
      marginY: template.attribution.marginY ?? template.attribution.margin,
    },
    aspect,
    theme,
    borderColors: borderFillColors(theme),
    pixelSize,
  };
}

/** The decoration over the map, inside the border ("" when off or on the border). */
export function decorationSvg(input: PosterEffectsInput): string {
  if (lightsOnBorder(input.decoration, input.inset)) return "";
  const { aspect, inset, credits } = input;
  const body = buildDecoration(
    input.decoration,
    { ...innerRect(aspect, inset), keepFree: creditSpots(aspect, credits.marginX, credits.marginY) },
    decorationColors(input.theme),
    input.seed,
    input.look,
  );
  return effectSvgDocument(body, input.aspect, input.pixelSize);
}

/** What lies on the border: its pattern and the light string ("" without either). */
export function borderFillSvg(input: PosterEffectsInput): string {
  const pattern = buildBorderFill(input.borderFill, input.aspect, input.inset, input.borderColors);
  const lights = lightsOnBorder(input.decoration, input.inset)
    ? buildBorderLights(input.aspect, input.inset, decorationColors(input.theme), input.seed)
    : "";
  const body = pattern + lights;
  return effectSvgDocument(body, input.aspect, input.pixelSize);
}
