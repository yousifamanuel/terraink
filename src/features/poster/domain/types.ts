import type { ResolvedTheme } from "@/features/theme/domain/types";
import type {
  MarkerIconDefinition,
  MarkerItem,
  MarkerProjectionInput,
} from "@/features/markers/domain/types";
import type { Route } from "@/features/routes/domain/types";
import type { PosterLayoutOptions } from "./posterStyleTemplates";

export interface CanvasSize {
  width: number;
  height: number;
  requestedWidth: number;
  requestedHeight: number;
  downscaleFactor: number;
}

/** Options passed to the export compositor (map snapshot + text overlay). */
export interface ExportOptions {
  theme: ResolvedTheme;
  center: { lat: number; lon: number };
  widthInches: number;
  heightInches: number;
  displayCity: string;
  displayCountry: string;
  displayContinent?: string;
  fontFamily: string;
  showPosterText: boolean;
  /** Pre-formatted coordinates for the poster; "" hides them. */
  coordinateText?: string;
  showOverlay?: boolean;
  /** Text position and alignment on the poster. */
  posterLayout?: Partial<PosterLayoutOptions>;
  includeCredits?: boolean;
  includeOsmAttribution?: boolean;
  markers?: MarkerItem[];
  markerIcons?: MarkerIconDefinition[];
  markerProjection?: MarkerProjectionInput;
  markerScaleX?: number;
  markerScaleY?: number;
  markerSizeScale?: number;
  routes?: Route[];
}

export interface Typography {
  displayCity: string;
  displayCountry: string;
  displayContinent?: string;
  fontFamily: string;
  showPosterText: boolean;
  /** Text position and alignment on the poster. */
  posterLayout?: Partial<PosterLayoutOptions>;
  includeCredits?: boolean;
  includeOsmAttribution?: boolean;
}
