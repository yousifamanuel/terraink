import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import i18n from "@/core/i18n";
import {
  posterReducer,
  type PosterState,
  type PosterAction,
  type PosterForm,
} from "../application/posterReducer";
import type { ResolvedTheme } from "@/features/theme/domain/types";
import { getTheme } from "@/features/theme/infrastructure/themeRepository";
import { applyThemeColorOverrides } from "@/features/theme/domain/colorPaths";
import { adjustThemeColors } from "@/features/theme/domain/colorAdjust";
import { generateMapStyle } from "@/features/map/infrastructure/maplibreStyle";
import type { StyleSpecification } from "maplibre-gl";
import type { MapInstanceRef } from "@/features/map/domain/types";
import { createDefaultMarkerSettings } from "@/features/markers/infrastructure/helpers";
import {
  loadCustomMarkerIcons,
  saveCustomMarkerIcons,
} from "@/features/markers/infrastructure/customIconStorage";
import { createDefaultRouteSettings } from "@/features/routes/infrastructure/helpers";
import {
  loadSavedThemes,
  saveSavedThemes,
} from "@/features/theme/infrastructure/savedThemesStorage";
import {
  loadUserDefaults,
  saveUserDefaults,
} from "@/features/settings/infrastructure/userDefaultsStorage";
import type { UserDefaults } from "@/features/settings/domain/types";
import { getLastRecentLocation } from "@/features/location/application/useRecentLocations";
import {
  DEFAULT_POSTER_LAYOUT,
  ROAD_GLOW_DEFAULT,
  ROAD_GLOW_MAX,
  ROAD_GLOW_MIN,
} from "@/features/poster/domain/posterStyleTemplates";
import { applyCampaignStart } from "@/features/campaigns/application/activeCampaign";
import { useCampaignThemeText } from "@/features/campaigns/application/useCampaignThemeText";
import { useAppThemeSync } from "@/features/appTheme/application/useAppTheme";

/* ────── Default form (moved from appConfig) ────── */

import {
  defaultLayoutId,
  getLayoutOption,
} from "@/features/layout/infrastructure/layoutRepository";
import { formatLayoutCm } from "@/features/layout/domain/layoutMatcher";
import { defaultThemeName } from "@/features/theme/infrastructure/themeRepository";
import {
  DEFAULT_POSTER_WIDTH_CM,
  DEFAULT_POSTER_HEIGHT_CM,
  DEFAULT_DISTANCE_METERS,
  DEFAULT_LAT,
  DEFAULT_LON,
} from "@/core/config";

const defaultLayoutOption = getLayoutOption(defaultLayoutId);
const defaultLayoutWidthCm = Number(
  defaultLayoutOption?.widthCm ?? DEFAULT_POSTER_WIDTH_CM,
);
const defaultLayoutHeightCm = Number(
  defaultLayoutOption?.heightCm ?? DEFAULT_POSTER_HEIGHT_CM,
);
const DEFAULT_LOCATION_LABEL =
  "Hanover, Region Hannover, Lower Saxony, Germany";

export const DEFAULT_FORM: PosterForm = {
  location: DEFAULT_LOCATION_LABEL,
  latitude: DEFAULT_LAT.toFixed(6),
  longitude: DEFAULT_LON.toFixed(6),
  distance: String(DEFAULT_DISTANCE_METERS),
  width: String(defaultLayoutWidthCm),
  height: String(defaultLayoutHeightCm),
  theme: defaultThemeName,
  layout: defaultLayoutId,
  displayCity: "Hanover",
  displayCountry: "Germany",
  displayContinent: "Europe",
  posterTitle: "",
  colorBrightness: "0",
  colorContrast: "0",
  colorSaturation: "0",
  colorHue: "0",
  colorWarmth: "0",
  colorInvert: false,
  colorGrayscale: false,
  colorKeepAcrossThemes: false,
  posterSubtitle: "",
  fontFamily: "",
  textPosition: DEFAULT_POSTER_LAYOUT.textPosition,
  textAlign: DEFAULT_POSTER_LAYOUT.textAlign,
  showBorder: DEFAULT_POSTER_LAYOUT.border,
  borderWidth: String(DEFAULT_POSTER_LAYOUT.borderWidth),
  borderLine: DEFAULT_POSTER_LAYOUT.borderLine,
  borderDash: DEFAULT_POSTER_LAYOUT.borderDash,
  borderThickness: String(DEFAULT_POSTER_LAYOUT.borderThickness),
  borderFill: DEFAULT_POSTER_LAYOUT.borderFill,
  decoration: DEFAULT_POSTER_LAYOUT.decoration,
  decorationSeed: DEFAULT_POSTER_LAYOUT.decorationSeed,
  decorationDensity: String(DEFAULT_POSTER_LAYOUT.decorationDensity),
  decorationSizeMin: String(DEFAULT_POSTER_LAYOUT.decorationSizeMin),
  decorationSizeMax: String(DEFAULT_POSTER_LAYOUT.decorationSizeMax),
  titleSize: String(DEFAULT_POSTER_LAYOUT.titleSize),
  subtitleSize: String(DEFAULT_POSTER_LAYOUT.subtitleSize),
  textOffset: String(DEFAULT_POSTER_LAYOUT.textOffset),
  showDivider: DEFAULT_POSTER_LAYOUT.showDivider,
  dividerStyle: DEFAULT_POSTER_LAYOUT.dividerStyle,
  dividerThickness: String(DEFAULT_POSTER_LAYOUT.dividerThickness),
  textGlow: DEFAULT_POSTER_LAYOUT.textGlow,
  textGlowStrength: String(DEFAULT_POSTER_LAYOUT.textGlowStrength),
  roadGlow: false,
  roadGlowStrength: String(ROAD_GLOW_DEFAULT),
  showPosterText: true,
  coordinateFormat: "nsew",
  showCoordinates: true,
  coordinateSeparator: "/",
  includeCredits: true,
  includeLandcover: true,
  includeBuildings: false,
  includeWater: true,
  includeParks: true,
  includeAeroway: true,
  includeRail: true,
  includeRoads: true,
  includeRoadPath: true,
  includeRoadMinorLow: true,
  includeRoadOutline: true,
  includeBorders: false,
  showMarkers: true,
  showRoutes: true,
};

function applyUserDefaultsToForm(
  baseForm: PosterForm,
  defaults: UserDefaults,
): PosterForm {
  const next: PosterForm = { ...baseForm };
  if (defaults.theme) next.theme = defaults.theme;
  if (defaults.layout) {
    next.layout = defaults.layout;
    // Width/height aren't saved separately — derive from the layout option so
    // a saved "linkedin_cover" actually loads with LinkedIn dimensions.
    const layoutOption = getLayoutOption(defaults.layout);
    if (layoutOption) {
      next.width = formatLayoutCm(layoutOption.widthCm);
      next.height = formatLayoutCm(layoutOption.heightCm);
    }
  }
  if (defaults.fontFamily !== undefined) next.fontFamily = defaults.fontFamily;
  return next;
}

/**
 * Start on the place picked last time, so the map never begins at the
 * default and then jumps (a late map event could otherwise restore it).
 */
function applyLastPlaceToForm(form: PosterForm): PosterForm {
  const last = getLastRecentLocation();
  if (!last) return form;
  return {
    ...form,
    location: last.label,
    latitude: last.lat.toFixed(6),
    longitude: last.lon.toFixed(6),
    displayCity: last.city,
    displayCountry: last.country,
    displayContinent: String(last.continent ?? "").trim(),
  };
}

function buildInitialState(): PosterState {
  const userDefaults = loadUserDefaults();
  return {
    // A running campaign opens on its main theme, unless one was saved.
    form: applyCampaignStart(
      applyLastPlaceToForm(applyUserDefaultsToForm(DEFAULT_FORM, userDefaults)),
      Boolean(userDefaults.theme),
      userDefaults.fontFamily !== undefined,
    ),
    customColors: {},
    savedThemes: [],
    userDefaults,
    markers: [],
    customMarkerIcons: [],
    markerDefaults: {
      ...createDefaultMarkerSettings(),
      color: getTheme(defaultThemeName).ui.text,
    },
    isMarkerEditorActive: false,
    activeMarkerId: null,
    routes: [],
    routeDefaults: {
      ...createDefaultRouteSettings(),
      color: getTheme(defaultThemeName).ui.text,
    },
    error: "",
    isExporting: false,
    isLocationFocused: false,
    isLocationLookupPending: false,
    mapZoom: Infinity,
    selectedLocation: null,
    userLocation: getLastRecentLocation(),
    displayNameOverrides: {
      city: false,
      country: false,
    },
  };
}

/* ────── Context shapes ────── */

interface PosterDispatchContextValue {
  dispatch: React.Dispatch<PosterAction>;
}

const PosterDispatchContext = createContext<PosterDispatchContextValue | null>(null);

interface PosterContextValue {
  state: PosterState;
  dispatch: React.Dispatch<PosterAction>;
  selectedTheme: ResolvedTheme;
  effectiveTheme: ResolvedTheme;
  mapStyle: StyleSpecification;
  mapRef: MapInstanceRef;
}

const PosterContext = createContext<PosterContextValue | null>(null);

/* ────── Provider ────── */

export function PosterProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(
    posterReducer,
    undefined,
    buildInitialState,
  );
  const mapRef = useRef(null) as MapInstanceRef;
  const lastSyncedMarkerThemeColorRef = useRef<string | null>(null);
  const lastSyncedRouteThemeColorRef = useRef<string | null>(null);
  const hasLoadedCustomIconsRef = useRef(false);
  const hasLoadedSavedThemesRef = useRef(false);
  const initialUserDefaultsRef = useRef(state.userDefaults);

  // A campaign's themes bring its font and text sizes; the app's look
  // follows the poster theme only when the visitor turned that on.
  useCampaignThemeText(state.form, dispatch);
  useAppThemeSync(state.form.theme);

  // The map opens on the DEFAULT_FORM coordinates. Reading the visitor's
  // position here would raise a permission prompt nobody asked for, so
  // locating stays behind the "use my location" control.

  const selectedTheme = useMemo(() => {
    const saved = state.savedThemes.find((t) => t.id === state.form.theme);
    if (saved) {
      return {
        name: saved.name,
        description: i18n.t("theme.summary.savedThemeDescription"),
        ui: { ...saved.colors.ui },
        map: {
          ...saved.colors.map,
          roads: { ...saved.colors.map.roads },
        },
      };
    }
    return getTheme(state.form.theme);
  }, [state.form.theme, state.savedThemes, i18n.language]);

  const {
    colorBrightness,
    colorContrast,
    colorSaturation,
    colorHue,
    colorWarmth,
    colorInvert,
    colorGrayscale,
  } = state.form;
  const effectiveTheme = useMemo(() => {
    const edited =
      Object.keys(state.customColors).length === 0
        ? selectedTheme
        : applyThemeColorOverrides(selectedTheme, state.customColors);
    // Color tab: one adjustment for every color, used by preview and exports.
    return adjustThemeColors(edited, {
      brightness: Number(colorBrightness) || 0,
      contrast: Number(colorContrast) || 0,
      saturation: Number(colorSaturation) || 0,
      hue: Number(colorHue) || 0,
      warmth: Number(colorWarmth) || 0,
      invert: Boolean(colorInvert),
      grayscale: Boolean(colorGrayscale),
    });
  }, [
    selectedTheme,
    state.customColors,
    colorBrightness,
    colorContrast,
    colorSaturation,
    colorHue,
    colorWarmth,
    colorInvert,
    colorGrayscale,
  ]);

  useEffect(() => {
    const markerThemeColor = effectiveTheme.ui.text;
    const previouslySynced = lastSyncedMarkerThemeColorRef.current;

    if (previouslySynced === markerThemeColor) {
      return;
    }

    lastSyncedMarkerThemeColorRef.current = markerThemeColor;
    dispatch({
      type: "SET_MARKER_DEFAULTS",
      defaults: { color: markerThemeColor },
      applyToMarkers: true,
    });
  }, [dispatch, effectiveTheme.ui.text]);

  useEffect(() => {
    const routeThemeColor = effectiveTheme.ui.text;
    if (lastSyncedRouteThemeColorRef.current === routeThemeColor) {
      return;
    }
    lastSyncedRouteThemeColorRef.current = routeThemeColor;
    dispatch({
      type: "SET_ROUTE_DEFAULTS",
      defaults: { color: routeThemeColor },
      applyToRoutes: true,
    });
  }, [dispatch, effectiveTheme.ui.text]);

  useEffect(() => {
    let isCancelled = false;

    void loadCustomMarkerIcons()
      .then((icons) => {
        if (isCancelled) {
          return;
        }
        hasLoadedCustomIconsRef.current = true;
        dispatch({ type: "SET_CUSTOM_MARKER_ICONS", icons });
      })
      .catch(() => {
        hasLoadedCustomIconsRef.current = true;
        // Ignore storage read failures.
      });

    return () => {
      isCancelled = true;
    };
  }, [dispatch]);

  useEffect(() => {
    if (!hasLoadedCustomIconsRef.current) {
      return;
    }
    void saveCustomMarkerIcons(state.customMarkerIcons).catch(() => {
      // Ignore storage write failures.
    });
  }, [state.customMarkerIcons]);

  useEffect(() => {
    const saved = loadSavedThemes();
    hasLoadedSavedThemesRef.current = true;
    if (saved.length > 0) {
      dispatch({ type: "SET_SAVED_THEMES", themes: saved });
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedSavedThemesRef.current) return;
    saveSavedThemes(state.savedThemes);
  }, [state.savedThemes]);

  useEffect(() => {
    if (state.userDefaults === initialUserDefaultsRef.current) return;
    saveUserDefaults(state.userDefaults);
  }, [state.userDefaults]);

  const mapStyle = useMemo(
    () =>
      generateMapStyle(effectiveTheme, {
        includeLandcover: state.form.includeLandcover,
        includeBuildings: state.form.includeBuildings,
        includeWater: state.form.includeWater,
        includeParks: state.form.includeParks,
        includeAeroway: state.form.includeAeroway,
        includeRail: state.form.includeRail,
        includeRoads: state.form.includeRoads,
        includeRoadPath: state.form.includeRoadPath,
        includeRoadMinorLow: state.form.includeRoadMinorLow,
        includeRoadOutline: state.form.includeRoadOutline,
        includeBorders: state.form.includeBorders,
        distanceMeters: Number(state.form.distance),
        roadGlow: state.form.roadGlow
          ? Math.min(
              ROAD_GLOW_MAX,
              Math.max(ROAD_GLOW_MIN, Number(state.form.roadGlowStrength) || ROAD_GLOW_DEFAULT),
            ) / 100
          : 0,
      }),
    [
      effectiveTheme,
      state.form.includeLandcover,
      state.form.includeBuildings,
      state.form.includeWater,
      state.form.includeParks,
      state.form.includeAeroway,
      state.form.includeRail,
      state.form.includeRoads,
      state.form.includeRoadPath,
      state.form.includeRoadMinorLow,
      state.form.includeRoadOutline,
      state.form.includeBorders,
      state.form.distance,
      state.form.roadGlow,
      state.form.roadGlowStrength,
    ],
  );

  const dispatchValue = useMemo<PosterDispatchContextValue>(
    () => ({ dispatch }),
    [dispatch],
  );

  const value = useMemo<PosterContextValue>(
    () => ({
      state,
      dispatch,
      selectedTheme,
      effectiveTheme,
      mapStyle,
      mapRef,
    }),
    [state, selectedTheme, effectiveTheme, mapStyle],
  );

  return (
    <PosterDispatchContext.Provider value={dispatchValue}>
      <PosterContext.Provider value={value}>{children}</PosterContext.Provider>
    </PosterDispatchContext.Provider>
  );
}

/* ────── Hook ────── */

export function usePosterContext(): PosterContextValue {
  const ctx = useContext(PosterContext);
  if (!ctx) {
    throw new Error("usePosterContext must be used within a PosterProvider");
  }
  return ctx;
}

export function usePosterDispatch(): PosterDispatchContextValue {
  const ctx = useContext(PosterDispatchContext);
  if (!ctx) {
    throw new Error("usePosterDispatch must be used within a PosterProvider");
  }
  return ctx;
}
