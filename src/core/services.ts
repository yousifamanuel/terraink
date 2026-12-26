/**
 * Pre-instantiated infrastructure services.
 *
 * This module creates singleton instances of the hexagonal adapters,
 * wiring them to the concrete cache and HTTP implementations.
 * Application hooks import from here instead of calling factories directly.
 */

import { localStorageCache } from "@/core/cache/localStorageCache";
import { fetchAdapter } from "@/core/http/fetchAdapter";
import { localFontsAdapter } from "@/core/fonts/localFontsAdapter";
import { createNominatimAdapter } from "@/features/location/infrastructure/nominatimAdapter";
import { createRecentLocationsStore } from "@/features/location/infrastructure/recentLocationsStore";
import i18n from "@/core/i18n";
import { FALLBACK_LANGUAGE } from "@/core/i18n/languages";

/* ── Location / Geocoding ── */

// Place names come in the app's language (the menu pick, else the browser's
// language when the app has it, else English).
const nominatim = createNominatimAdapter(
  fetchAdapter,
  localStorageCache,
  () => i18n.resolvedLanguage || FALLBACK_LANGUAGE,
);

export const searchLocations = nominatim.searchLocations;
export const geocodeLocation = nominatim.geocodeLocation;
export const reverseGeocodeCoordinates = nominatim.reverseGeocode;

/* ── Recent location history ── */

const recentLocations = createRecentLocationsStore();

export const listRecentLocations = recentLocations.list;
export const addRecentLocation = recentLocations.add;
export const removeRecentLocation = recentLocations.remove;
export const clearRecentLocations = recentLocations.clear;

/* ── Fonts ── */

export const ensureFont =
  localFontsAdapter.ensureFont.bind(localFontsAdapter);

/* ── Poster compositing ── */

export { compositeExport, resolveCanvasSize } from "@/features/poster/infrastructure/renderer";

/* ── Export helpers ── */

export { captureMapAsCanvas } from "@/features/export/infrastructure/mapExporter";

export { createPngBlob } from "@/features/export/infrastructure/pngExporter";
export { createLayeredSvgBlobFromMap } from "@/features/export/infrastructure/layeredSvgExporter";

export { createPdfBlobFromCanvas } from "@/features/export/infrastructure/pdfExporter";

export { createPosterFilename } from "@/features/export/infrastructure/filenameGenerator";

export { triggerDownloadBlob } from "@/features/export/infrastructure/fileDownloader";
export {
  loadFavoriteThemeIds,
  saveFavoriteThemeIds,
} from "@/features/theme/infrastructure/favoriteThemesStorage";
export {
  loadStartupWindowHidden,
  saveStartupWindowHidden,
} from "@/features/location/infrastructure/startupWindowStorage";
export {
  loadLayoutAnimationEnabled,
  saveLayoutAnimationEnabled,
} from "@/features/poster/infrastructure/layoutAnimationStorage";
export {
  loadFileNameParts,
  saveFileNameParts,
} from "@/features/export/infrastructure/fileNamePartsStorage";
export {
  loadAllTimeDownloadCount,
  saveAllTimeDownloadCount,
} from "@/features/export/infrastructure/downloadCountStorage";
export {
  loadVideoGuideState,
  saveVideoGuideState,
} from "@/features/export/infrastructure/videoGuideStorage";
export {
  fetchUpdateReleases,
  resolveUpdateImage,
  loadNewsSeenVersion,
  saveNewsSeenVersion,
} from "@/features/updates/infrastructure/updatesFeed";

/* ── Campaigns ── */

export { loadBundledCampaigns } from "@/features/campaigns/infrastructure/campaignBundle";
export {
  isCampaignSeen,
  isCampaignTabSeen,
  loadCampaignChoice,
  markCampaignSeen,
  markCampaignTabSeen,
  saveCampaignChoice,
  type CampaignChoice,
} from "@/features/campaigns/infrastructure/campaignPrefsStorage";
export {
  getTheme,
  registerThemes,
  themeOptions,
} from "@/features/theme/infrastructure/themeRepository";

/* ── App theme ── */

export {
  applyAppThemeVars,
  loadAppThemeFollow,
  saveAppThemeFollow,
} from "@/features/appTheme/infrastructure/appThemeDocument";
export {
  defaultThemeName,
  getThemeAppSection,
} from "@/features/theme/infrastructure/themeRepository";

/* ── Feature hints ── */

export { loadBundledHints } from "@/features/hints/infrastructure/hintsBundle";
export {
  loadSeenHints,
  saveSeenHints,
} from "@/features/hints/infrastructure/hintsSeenStorage";

/* ── Analytics ── */

export { trackEvent, setUserProperty } from "@/core/analytics/gtagAnalytics";
export { loadAds } from "@/core/ads/adsenseLoader";

/* ── Legal docs ── */

export { fetchMarkdownDoc } from "@/features/legal/infrastructure/legalDocsAdapter";

/* ── Routes ── */

export { gpxParser } from "@/features/routes/infrastructure/gpxParser";
export { drawRoutesOnCanvas } from "@/features/routes/infrastructure/rendering";
