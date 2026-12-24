import type { PosterLayoutOptions } from "@/features/poster/domain/posterStyleTemplates";
import type { PosterForm } from "./posterReducer";

/** The poster form's layout settings, shared by the preview and every export. */
export function getPosterLayoutOptions(form: PosterForm): PosterLayoutOptions {
  return {
    textPosition: form.textPosition,
    textAlign: form.textAlign,
    border: form.showBorder,
    borderWidth: Number(form.borderWidth),
    borderLine: form.borderLine,
    borderDash: form.borderDash,
    borderThickness: Number(form.borderThickness),
    borderFill: form.borderFill,
    decoration: form.decoration,
    decorationSeed: form.decorationSeed,
    decorationDensity: Number(form.decorationDensity),
    decorationSizeMin: Number(form.decorationSizeMin),
    decorationSizeMax: Number(form.decorationSizeMax),
    titleSize: Number(form.titleSize),
    subtitleSize: Number(form.subtitleSize),
    textOffset: Number(form.textOffset),
    showDivider: form.showDivider,
    dividerStyle: form.dividerStyle,
    dividerThickness: Number(form.dividerThickness),
    textGlow: form.textGlow,
    textGlowStrength: Number(form.textGlowStrength),
  };
}
