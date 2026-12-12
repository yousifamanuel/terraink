import { memo, useId, type CSSProperties } from "react";
import type { MarkerIconDefinition } from "@/features/markers/domain/types";
import {
  MARKER_SHADE_DARKEN,
  MARKER_SHADE_OPACITY_BOOST,
} from "@/features/markers/domain/constants";

interface MarkerVisualProps {
  icon: MarkerIconDefinition;
  size: number;
  color: string;
  className?: string;
}

const MarkerVisual = memo(function MarkerVisual({
  icon,
  size,
  color,
  className = "",
}: MarkerVisualProps) {
  const isThemeTintedMarkerSvg =
    icon.kind === "image" &&
    Boolean(icon.tintWithMarkerColor) &&
    Boolean(icon.dataUrl);
  // Filter that fills see-through parts with a darker solid shade.
  const shadeFilterId = `marker-shade-${useId().replace(/:/g, "")}`;

  return (
    <span
      className={`marker-visual ${className}`.trim()}
      style={
        {
          "--marker-size": `${size}px`,
          "--marker-color": color,
        } as CSSProperties
      }
    >
      {isThemeTintedMarkerSvg ? (
        <>
          <svg className="marker-visual__shade-filter" aria-hidden="true">
            <filter id={shadeFilterId} colorInterpolationFilters="sRGB">
              <feComponentTransfer in="SourceGraphic" result="under">
                <feFuncR type="linear" slope={MARKER_SHADE_DARKEN} />
                <feFuncG type="linear" slope={MARKER_SHADE_DARKEN} />
                <feFuncB type="linear" slope={MARKER_SHADE_DARKEN} />
                <feFuncA type="linear" slope={MARKER_SHADE_OPACITY_BOOST} />
              </feComponentTransfer>
              <feMerge>
                <feMergeNode in="under" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </svg>
          {/* The filter sits on a wrapper: on the masked element itself it
              would run before the mask and see a plain square. */}
          <span
            className="marker-visual__shade"
            style={{ filter: `url(#${shadeFilterId})` }}
          >
            <span
              className="marker-visual__image-mask"
              aria-hidden="true"
              style={
                {
                  "--marker-mask-url": `url(${icon.dataUrl})`,
                } as CSSProperties
              }
            />
          </span>
        </>
      ) : icon.kind === "image" && icon.dataUrl ? (
        <img
          className="marker-visual__image"
          src={icon.dataUrl}
          alt=""
          aria-hidden="true"
        />
      ) : (
        icon.component ? (
          <span className="marker-visual__icon" aria-hidden="true">
            <icon.component size={size} color={color} />
          </span>
        ) : (
          <span
            className="marker-visual__icon"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: icon.svgMarkup ?? "" }}
          />
        )
      )}
    </span>
  );
});

export default MarkerVisual;
