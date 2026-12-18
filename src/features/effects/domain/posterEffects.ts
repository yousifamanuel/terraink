import type { PosterStyleTemplate } from "@/features/poster/domain/posterStyleTemplates";
import { getThemeColorByPath } from "@/features/theme/domain/colorPaths";
import type { ResolvedTheme } from "@/features/theme/domain/types";
import { buildBorderFill } from "./borderFills";
import { buildDecoration } from "./decorations";
import { effectSvgDocument, innerRect } from "./effectSvg";
import { decorationColors, type BorderFillColors, type BorderFillId, type DecorationId } from "./types";

/** What a poster needs to draw its effects; shared by preview and exports. */
export interface PosterEffectsInput {
  decoration: DecorationId;
  /** Shuffle seed for the decoration. */
  seed: number;
  borderFill: BorderFillId;
  /** Border width as a share of the shorter side; 0 without a border. */
  inset: number;
  /** Poster width ÷ height. */
  aspect: number;
  theme: ResolvedTheme;
  borderColors: BorderFillColors;
  /** Export size in px; omitted for the preview (stretches to its box). */
  pixelSize?: { width: number; height: number };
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
    borderFill: template.frame.fill ?? "plain",
    inset: template.frame.type === "none" ? 0 : template.frame.inset,
    aspect,
    theme,
    borderColors: {
      base: getThemeColorByPath(theme, "ui.border"),
      pattern: getThemeColorByPath(theme, "ui.borderLine"),
    },
    pixelSize,
  };
}

/** The decoration over the map, inside the border ("" when off). */
export function decorationSvg(input: PosterEffectsInput): string {
  const body = buildDecoration(
    input.decoration,
    innerRect(input.aspect, input.inset),
    decorationColors(input.theme),
    input.seed,
  );
  return effectSvgDocument(body, input.aspect, input.pixelSize);
}

/** The patterned border band ("" for a plain border or no border). */
export function borderFillSvg(input: PosterEffectsInput): string {
  const body = buildBorderFill(input.borderFill, input.aspect, input.inset, input.borderColors);
  return effectSvgDocument(body, input.aspect, input.pixelSize);
}
