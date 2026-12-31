import { useCallback, useMemo } from "react";
import { getPosterLayoutOptions } from "@/features/poster/application/posterLayoutOptions";
import { formatCoordinates } from "@/shared/geo/posterBounds";
import { resolvePosterNames } from "@/features/poster/domain/posterNames";
import i18n from "@/core/i18n";
import { usePosterContext } from "@/features/poster/ui/PosterContext";
import { localStorageCache } from "@/core/cache/localStorageCache";
import type { ExportFormat } from "@/features/export/domain/types";
import { captureMapAsCanvas } from "@/features/export/infrastructure/mapExporter";
import { compositeExport } from "@/features/poster/infrastructure/renderer";
import { resolveCanvasSize } from "@/features/poster/infrastructure/renderer/canvas";
import { getAllMarkerIcons } from "@/features/markers/infrastructure/iconRegistry";
import { ensureFont } from "@/core/services";
import {
  createPngBlob,
  createPdfBlobFromCanvas,
  createLayeredSvgBlobFromMap,
  createPosterFilename,
  loadFileNameParts,
  triggerDownloadBlob,
} from "@/core/services";
import { resolveFileThemeName } from "@/features/export/domain/fileName";
import {
  APP_VERSION,
  CM_PER_INCH,
  DEFAULT_POSTER_WIDTH_CM,
  DEFAULT_POSTER_HEIGHT_CM,
} from "@/core/config";
import {
  trackEvent,
  setUserProperty,
  loadAllTimeDownloadCount,
  saveAllTimeDownloadCount,
} from "@/core/services";
import { shouldOfferVideoGuide } from "./videoGuidePrompt";
import { getDisplayMode } from "./useSessionAnalytics";

const EXPORT_COUNT_STORAGE_KEY = "terraink.poster.count";

export type SupportPromptVariant = "follow" | "videoGuide";

export interface SupportPromptState {
  posterNumber: number;
  variant: SupportPromptVariant;
}

export const SUPPORT_PROMPT_EVENT = "terraink:support-prompt";

// Use a 1-year TTL so the export count persists across sessions.
const EXPORT_COUNT_TTL_MS = 365 * 24 * 60 * 60 * 1000;

// Report time-to-first-export once per session (not per export).
let firstExportTimed = false;

// Timestamp of the last export this session, for measuring the gap between
// exports. Stays null until the first export, so the param is omitted then.
let lastExportAt: number | null = null;

/**
 * Fires the analytics for a successful export: the poster_exported event,
 * the once-per-session time-to-first-export, and the lifetime_export_count
 * user property (the current total, not a per-event log entry).
 */
function reportExportSuccess(
  nextCount: number,
  exportParams: Record<string, string | number | boolean>,
): void {
  trackEvent("poster_exported", exportParams);

  if (!firstExportTimed) {
    firstExportTimed = true;
    trackEvent("time_to_first_export", {
      seconds_to_first_export: Math.round(
        (Date.now() - performance.timeOrigin) / 1000,
      ),
    });
  }

  lastExportAt = Date.now();
  setUserProperty("lifetime_export_count", nextCount);
}

function readPosterExportCount(): number {
  const stored = localStorageCache.read<number>(
    EXPORT_COUNT_STORAGE_KEY,
    EXPORT_COUNT_TTL_MS,
  );
  if (typeof stored === "number" && Number.isFinite(stored) && stored >= 0) {
    return Math.floor(stored);
  }
  return 0;
}

function writePosterExportCount(nextCount: number): void {
  localStorageCache.write(EXPORT_COUNT_STORAGE_KEY, nextCount);
}

/**
 * Downloads across all app versions. The first time, it starts from the
 * count of the current version (the only one known so far).
 */
function readAllTimeExportCount(): number {
  return loadAllTimeDownloadCount() ?? readPosterExportCount();
}

/**
 * Provides handlers for exporting the live poster preview as PNG or PDF.
 *
 * Flow:
 * 1. Resize MapLibre container to full export resolution.
 * 2. Wait for tiles at new resolution.
 * 3. Snapshot the WebGL canvas.
 * 4. Composite fades + text onto the snapshot.
 * 5. Download.
 */
export function useExport() {
  const { state, dispatch, effectiveTheme, mapRef } = usePosterContext();
  const { form } = state;
  const fileThemeName = resolveFileThemeName(form.theme, state.savedThemes);
  const hasVisibleMarkers = form.showMarkers && state.markers.length > 0;
  const visibleRoutes = useMemo(
    () =>
      form.showRoutes
        ? state.routes.filter((route) => route.visible)
        : [],
    [form.showRoutes, state.routes],
  );
  const hasVisibleOverlays = hasVisibleMarkers || visibleRoutes.length > 0;

  const registerSuccessfulExport = useCallback(
    (nextCount: number, nextVersionCount: number) => {
      writePosterExportCount(nextVersionCount);
      saveAllTimeDownloadCount(nextCount);

      // Prompt cadence: the first download and every 3rd after →
      // 1, 4, 7, … The video guide shows until it is opened (or closed three
      // times), then the follow prompt. Donate lives in the header; ad
      // interstitials are handled by Google's vignette/Offerwall.
      let variant: SupportPromptVariant | null = null;
      if ((nextCount - 1) % 3 === 0) {
        variant = shouldOfferVideoGuide() ? "videoGuide" : "follow";
      }

      if (variant) {
        window.dispatchEvent(
          new CustomEvent(SUPPORT_PROMPT_EVENT, {
            detail: { posterNumber: nextCount, variant },
          }),
        );
      }
    },
    [],
  );

  const exportPoster = useCallback(
    async (format: ExportFormat, options?: { downscale?: boolean }) => {
      const map = mapRef.current;
      if (!map) {
        dispatch({ type: "SET_ERROR", error: i18n.t("export.errors.mapNotReady") });
        return;
      }

      dispatch({ type: "SET_EXPORT_STATUS", exporting: true });

      try {
        // Ensure font is loaded before compositing text
        if (form.showPosterText && form.fontFamily.trim()) {
          await ensureFont(form.fontFamily.trim());
        }

        const widthCm = Number(form.width) || DEFAULT_POSTER_WIDTH_CM;
        const heightCm = Number(form.height) || DEFAULT_POSTER_HEIGHT_CM;
        const dpi = 300;
        const widthInches = widthCm / CM_PER_INCH;
        const heightInches = heightCm / CM_PER_INCH;

        // Aggregate, non-personal export data. Use only the structured city /
        // country — never raw input (form.location) or coordinates.
        // All-time count (survives updates) and the count for this version.
        const nextCount = readAllTimeExportCount() + 1;
        const nextVersionCount = readPosterExportCount() + 1;
        const secondsBetweenExports =
          lastExportAt !== null
            ? Math.round((Date.now() - lastExportAt) / 1000)
            : null;
        const exportParams = {
          format,
          poster_city: form.displayCity.trim() || "unknown",
          poster_country: form.displayCountry.trim() || "unknown",
          theme: form.theme,
          poster_size: `${widthCm}x${heightCm}`,
          font: form.fontFamily.trim() || "default",
          has_markers: hasVisibleMarkers,
          has_routes: visibleRoutes.length > 0,
          export_number: nextCount,
          version_export_number: nextVersionCount,
          app_release: APP_VERSION,
          display_mode: getDisplayMode(),
          ...(secondsBetweenExports !== null
            ? { seconds_between_exports: secondsBetweenExports }
            : {}),
        };

        const size = resolveCanvasSize(widthInches, heightInches, options?.downscale ?? true);

        const lat = Number(form.latitude) || 0;
        const lon = Number(form.longitude) || 0;
        const coordinateText = form.showCoordinates
          ? formatCoordinates(lat, lon, {
              format: form.coordinateFormat,
              separator: form.coordinateSeparator,
            })
          : "";

        // Same title / subtitle as the preview shows at this zoom.
        const posterNames = resolvePosterNames({
          city: form.displayCity,
          country: form.displayCountry,
          continent: form.displayContinent,
          location: form.location,
          customTitle: form.posterTitle,
          customSubtitle: form.posterSubtitle,
          overrides: state.displayNameOverrides,
          zoom: state.mapZoom,
        });

        if (format === "svg") {
          const svgBlob = await createLayeredSvgBlobFromMap({
            map,
            exportWidth: size.width,
            exportHeight: size.height,
            theme: effectiveTheme,
            center: { lat, lon },
            displayCity: posterNames.title,
            displayCountry: posterNames.subtitle,
            fontFamily: form.fontFamily.trim(),
            showPosterText: form.showPosterText,
            coordinateText,
            showOverlay: form.showMarkers,
            includeCredits: form.includeCredits,
            includeOsmAttribution: form.includeOsmAttribution,
            posterLayout: getPosterLayoutOptions(form),
            markers: hasVisibleMarkers ? state.markers : [],
            markerIcons: hasVisibleOverlays
              ? getAllMarkerIcons(state.customMarkerIcons)
              : [],
            routes: visibleRoutes,
          });
          const svgFilename = createPosterFilename({
            ...posterNames,
            themeName: fileThemeName,
            parts: loadFileNameParts(),
            extension: "svg",
          });
          await triggerDownloadBlob(svgBlob, svgFilename);
          reportExportSuccess(nextCount, exportParams);
          registerSuccessfulExport(nextCount, nextVersionCount);
          dispatch({ type: "SET_EXPORT_STATUS", exporting: false });
          return;
        }

        // 1. Capture map at full export resolution
        const {
          canvas: mapCanvas,
          markerProjection,
          markerScaleX,
          markerScaleY,
          markerSizeScale,
        } = await captureMapAsCanvas(map, size.width, size.height);

        // 2. Composite fades + text
        const { canvas } = await compositeExport(mapCanvas, {
          theme: effectiveTheme,
          center: { lat, lon },
          widthInches,
          heightInches,
          displayCity: posterNames.title,
          displayCountry: posterNames.subtitle,
          fontFamily: form.fontFamily.trim(),
          showPosterText: form.showPosterText,
          coordinateText,
          showOverlay: form.showMarkers,
          includeCredits: form.includeCredits,
          includeOsmAttribution: form.includeOsmAttribution,
          posterLayout: getPosterLayoutOptions(form),
          markers: hasVisibleMarkers ? state.markers : [],
          markerIcons: hasVisibleOverlays
            ? getAllMarkerIcons(state.customMarkerIcons)
            : [],
          markerProjection: hasVisibleOverlays ? markerProjection : undefined,
          markerScaleX: hasVisibleOverlays ? markerScaleX : undefined,
          markerScaleY: hasVisibleOverlays ? markerScaleY : undefined,
          markerSizeScale: hasVisibleOverlays ? markerSizeScale : undefined,
          routes: visibleRoutes,
        });

        // 3. Download
        const filename = createPosterFilename({
          ...posterNames,
          themeName: fileThemeName,
          parts: loadFileNameParts(),
          extension: format,
        });

        if (format === "pdf") {
          const pdfBlob = createPdfBlobFromCanvas(canvas, {
            widthCm,
            heightCm,
          });
          await triggerDownloadBlob(pdfBlob, filename);
        } else {
          const pngBlob = await createPngBlob(canvas, dpi);
          await triggerDownloadBlob(pngBlob, filename);
        }

        reportExportSuccess(nextCount, exportParams);
        registerSuccessfulExport(nextCount, nextVersionCount);
        dispatch({ type: "SET_EXPORT_STATUS", exporting: false });
      } catch (err) {
        const message = err instanceof Error ? err.message : i18n.t("export.errors.exportFailed");
        trackEvent("export_failed", { format, reason: message, app_release: APP_VERSION });
        dispatch({ type: "SET_EXPORT_STATUS", exporting: false, error: message });
      }
    },
    [
      mapRef,
      form,
      effectiveTheme,
      dispatch,
      hasVisibleMarkers,
      hasVisibleOverlays,
      visibleRoutes,
      registerSuccessfulExport,
      state.markers,
      state.customMarkerIcons,
      state.displayNameOverrides,
      state.mapZoom,
      fileThemeName,
    ],
  );

  const handleDownloadPng = useCallback(
    () => exportPoster("png"),
    [exportPoster],
  );

  const handleDownloadPdf = useCallback(
    () => exportPoster("pdf"),
    [exportPoster],
  );

  const handleDownloadSvg = useCallback(
    () => exportPoster("svg"),
    [exportPoster],
  );

  return {
    isExporting: state.isExporting,
    exportPoster,
    handleDownloadPng,
    handleDownloadPdf,
    handleDownloadSvg,
  };
}
