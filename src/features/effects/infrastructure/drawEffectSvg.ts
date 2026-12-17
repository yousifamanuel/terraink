import { svgDataUrl } from "@/features/effects/domain/effectSvg";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Effect image failed to load"));
    image.src = src;
  });
}

/**
 * Draws an effect SVG document over the whole canvas. The document carries
 * the canvas size, so it is rendered sharp at full export resolution.
 */
export async function drawEffectSvg(
  ctx: CanvasRenderingContext2D,
  svg: string,
  width: number,
  height: number,
): Promise<void> {
  if (!svg) return;
  const image = await loadImage(svgDataUrl(svg));
  ctx.drawImage(image, 0, 0, width, height);
}
