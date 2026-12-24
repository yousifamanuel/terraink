import { CM_PER_INCH, DEFAULT_POSTER_HEIGHT_CM, DEFAULT_POSTER_WIDTH_CM } from "@/core/config";
import { resolveCanvasSize } from "@/core/services";
import type { PosterForm } from "@/features/poster/application/posterReducer";
import { pieceDiameter } from "../domain/decorations";

/**
 * Turns a size in percent into the width a decoration's piece has in the
 * downloaded poster, in pixels.
 */
export function pieceSizeInPixels(form: PosterForm): (percent: number) => number {
  const { width, height } = resolveCanvasSize(
    (Number(form.width) || DEFAULT_POSTER_WIDTH_CM) / CM_PER_INCH,
    (Number(form.height) || DEFAULT_POSTER_HEIGHT_CM) / CM_PER_INCH,
  );
  const full = pieceDiameter(form.decoration) * Math.min(width, height);
  return (percent) => Math.round((full * percent) / 100);
}
