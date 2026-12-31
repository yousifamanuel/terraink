import { useEffect, useMemo, useState } from "react";
import { posterTitleWeight } from "@/core/fonts";
import { measureTextWidthPerPx } from "@/shared/utils/textFit";
import { formatCoordinates } from "@/shared/geo/posterBounds";
import { APP_CREDIT_URL } from "@/core/config";
import { withAlpha } from "@/shared/utils/color";
import {
  TEXT_DIMENSION_REFERENCE_PX,
  CITY_FONT_BASE_PX,
  COUNTRY_FONT_BASE_PX,
  COORDS_FONT_BASE_PX,
  ATTRIBUTION_FONT_BASE_PX,
  ATTRIBUTION_FONT_FAMILY,
  DIVIDER_BASE_PX,
  dividerDash,
  formatCityLabel,
  textGlowShadow,
  computeCityFontScale,
  computeAttributionColor,
} from "@/features/poster/domain/textLayout";
import {
  frameLineDash,
  frameLineEdges,
  type PosterStyleTemplate,
} from "@/features/poster/domain/posterStyleTemplates";
import type { ResolvedTheme } from "@/features/theme/domain/types";
import {
  borderFillSvg,
  decorationSvg,
  posterEffectsInput,
} from "@/features/effects/domain/posterEffects";
import { svgDataUrl } from "@/features/effects/domain/effectSvg";
import PosterLines, { LINE_UNITS, posterLineBox } from "./PosterLines";

/** Share of the text box the title may fill, so letters never touch its edge. */
const TITLE_FIT = 0.98;

interface PosterTextOverlayProps {
  city: string;
  country: string;
  lat: number;
  lon: number;
  fontFamily: string;
  textColor: string;
  landColor: string;
  /** Poster background, used for the band outside the border. */
  backgroundColor: string;
  /** Border area and border line colors (theme; default bg / text). */
  borderColor: string;
  borderLineColor: string;
  showPosterText: boolean;
  /** Pre-formatted coordinates; "" hides them. */
  coordinateText?: string;
  includeCredits: boolean;
  includeOsmAttribution: boolean;
  showOverlay: boolean;
  template: PosterStyleTemplate;
  /** Poster width ÷ height and theme, for the decoration and border pattern. */
  aspect: number;
  theme: ResolvedTheme;
}

export default function PosterTextOverlay({
  city,
  country,
  lat,
  lon,
  fontFamily,
  textColor,
  landColor,
  backgroundColor,
  borderColor,
  borderLineColor,
  showPosterText,
  coordinateText,
  includeCredits,
  includeOsmAttribution,
  showOverlay,
  template,
  aspect,
  theme,
}: PosterTextOverlayProps) {
  const toCqMin = (px: number) => (px / TEXT_DIMENSION_REFERENCE_PX) * 100;
  const text = template.text;

  const titleFont = fontFamily
    ? `"${fontFamily}", "Space Grotesk", sans-serif`
    : '"Space Grotesk", sans-serif';
  const bodyFont = fontFamily
    ? `"${fontFamily}", "IBM Plex Mono", monospace`
    : '"IBM Plex Mono", monospace';

  const cityLabel = formatCityLabel(city, text.letterSpacedCity);
  // Outer glow on the title, in the text color (same sizes as the export).
  const titleShadow = textGlowShadow(textColor, text.glow);
  const titleWeight = posterTitleWeight(fontFamily);
  // Re-measure once the title font has loaded (it may arrive after render).
  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => {
    let alive = true;
    void document.fonts
      ?.load(`${titleWeight} 40px ${titleFont}`, cityLabel)
      .then(() => {
        if (alive) setFontsReady((count) => count + 1);
      });
    return () => {
      alive = false;
    };
  }, [titleFont, titleWeight, cityLabel]);
  const widthPerPx = useMemo(
    () => measureTextWidthPerPx(cityLabel.toUpperCase(), titleWeight, titleFont),
    [cityLabel, titleWeight, titleFont, fontsReady],
  );
  // The title stays on one line: it never grows wider than the text box.
  const wantedCityCqmin =
    toCqMin(CITY_FONT_BASE_PX) * computeCityFontScale(city) * text.cityScale;
  const cityFontSize =
    widthPerPx > 0
      ? `min(${wantedCityCqmin}cqmin, ${(text.width * 100 * TITLE_FIT) / widthPerPx}cqw)`
      : `${wantedCityCqmin}cqmin`;
  const countryFontSize = `${
    toCqMin(COUNTRY_FONT_BASE_PX) * text.countryScale
  }cqmin`;
  const coordsFontSize = `${toCqMin(COORDS_FONT_BASE_PX) * text.coordsScale}cqmin`;
  const attributionFontSize = `${toCqMin(ATTRIBUTION_FONT_BASE_PX)}cqmin`;
  const attributionColor = computeAttributionColor(textColor, landColor, showOverlay);
  const attributionOpacity = showOverlay ? 0.55 : 0.9;
  const margin = template.attribution.margin * 100;
  const marginY = (template.attribution.marginY ?? template.attribution.margin) * 100;
  const attributionBaseStyle = {
    fontFamily: ATTRIBUTION_FONT_FAMILY,
    color: attributionColor,
    opacity: attributionOpacity,
    fontSize: attributionFontSize,
  };
  const textBoxStyle = {
    left:
      text.align === "center"
        ? `${(text.x - text.width / 2) * 100}%`
        : text.align === "right"
          ? `${(text.x - text.width) * 100}%`
          : `${text.x * 100}%`,
    width: `${text.width * 100}%`,
    textAlign: text.align,
  } as const;
  const creditPosition =
    template.attribution.side === "right"
      ? {
          right: `${margin}%`,
          bottom: `calc(${marginY}% + ${toCqMin(ATTRIBUTION_FONT_BASE_PX) * 1.25}cqmin)`,
          textAlign: "right" as const,
        }
      : template.attribution.side === "stacked-left"
        ? {
            left: `${margin}%`,
            bottom: `calc(${marginY}% + ${toCqMin(ATTRIBUTION_FONT_BASE_PX) * 1.25}cqmin)`,
            textAlign: "left" as const,
          }
        : {
            left: `${margin}%`,
            bottom: `${marginY}%`,
            textAlign: "left" as const,
          };

  // Border line and divider in the units of PosterLines, as in the export.
  const lineBox = posterLineBox(aspect);
  const frameInset = template.frame.inset * LINE_UNITS;
  const frameLine = (template.frame.thickness ?? 0.0025) * LINE_UNITS;
  const dividerLine =
    (DIVIDER_BASE_PX / TEXT_DIMENSION_REFERENCE_PX) * LINE_UNITS * (text.dividerScale ?? 1);

  // Same drawings as the exports, stretched over the poster.
  const effects = useMemo(() => {
    const input = posterEffectsInput(template, aspect, theme);
    return {
      decoration: svgDataUrl(decorationSvg(input)),
      borderFill: svgDataUrl(borderFillSvg(input)),
    };
  }, [template, aspect, theme]);

  return (
    <div className="poster-text-overlay" style={{ color: textColor }}>
      {effects.decoration ? (
        <img className="poster-effect-layer" src={effects.decoration} alt="" aria-hidden="true" />
      ) : null}
      {template.frame.type !== "none" ? (
        <>
          {/* cqmin = share of the shorter side, so the band is even on all sides */}
          {template.frame.type === "mat" ? (
            <div
              className="poster-border-band"
              style={{
                borderWidth: `${template.frame.inset * 100}cqmin`,
                borderColor: borderColor,
              }}
            />
          ) : null}
          <PosterLines aspect={aspect}>
            {frameLineEdges(template.frame, frameInset, frameLine).map((edge) => {
              const at = edge + frameLine / 2;
              return (
                <rect
                  key={edge}
                  x={at}
                  y={at}
                  width={lineBox.width - at * 2}
                  height={lineBox.height - at * 2}
                  fill="none"
                  stroke={withAlpha(borderLineColor, template.frame.alpha)}
                  strokeWidth={frameLine}
                  strokeDasharray={frameLineDash(template.frame, frameLine).join(" ") || undefined}
                />
              );
            })}
          </PosterLines>
          {effects.borderFill ? (
            <img className="poster-effect-layer" src={effects.borderFill} alt="" aria-hidden="true" />
          ) : null}
        </>
      ) : null}

      {showPosterText && (
        <>
          {text.panel ? (
            <div
              className="poster-template-panel"
              style={{
                left: `${text.panel.x * 100}%`,
                top: `${text.panel.y * 100}%`,
                width: `${text.panel.width * 100}%`,
                height: `${text.panel.height * 100}%`,
                backgroundColor: withAlpha(landColor, text.panel.alpha),
                borderColor: withAlpha(textColor, 0.22),
              }}
            />
          ) : null}

          <p
            className="poster-city"
            style={{
              fontFamily: titleFont,
              fontWeight: posterTitleWeight(fontFamily),
              top: `${text.cityY * 100}%`,
              fontSize: cityFontSize,
              textShadow: titleShadow,
              ...textBoxStyle,
            }}
          >
            {cityLabel}
          </p>

          {text.showDivider ? (
            <PosterLines aspect={aspect} isText>
              <line
                x1={lineBox.width * (text.dividerStart ?? 0.4)}
                x2={lineBox.width * (text.dividerEnd ?? 0.6)}
                y1={lineBox.height * (text.dividerY ?? text.countryY)}
                y2={lineBox.height * (text.dividerY ?? text.countryY)}
                stroke={textColor}
                strokeWidth={dividerLine}
                strokeLinecap={text.dividerStyle === "dotted" ? "round" : "butt"}
                strokeDasharray={dividerDash(text.dividerStyle, dividerLine).join(" ") || undefined}
              />
            </PosterLines>
          ) : null}

          <p
            className="poster-country"
            style={{
              fontFamily: titleFont,
              top: `${text.countryY * 100}%`,
              fontSize: countryFontSize,
              ...textBoxStyle,
            }}
          >
            {country.toUpperCase()}
          </p>
          {coordinateText !== "" ? (
            <p
              className="poster-coords"
              style={{
                fontFamily: bodyFont,
                top: `${text.coordsY * 100}%`,
                fontSize: coordsFontSize,
                ...textBoxStyle,
              }}
            >
              {coordinateText ?? formatCoordinates(lat, lon)}
            </p>
          ) : null}
        </>
      )}

      {includeOsmAttribution ? <span
        className="poster-attribution"
        style={{
          ...attributionBaseStyle,
          bottom: `${marginY}%`,
          right: `${margin}%`,
        }}
      >
        &copy; OpenStreetMap
      </span> : null}

      {includeCredits && (
        <span
          className="poster-credits"
          style={{
            ...attributionBaseStyle,
            ...creditPosition,
          }}
        >
          &copy; {APP_CREDIT_URL}
        </span>
      )}
    </div>
  );
}
