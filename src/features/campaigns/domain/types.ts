import { isBorderFillId, isDecorationId } from "@/features/effects/domain/types";
import type { BorderFillId, DecorationId } from "@/features/effects/domain/types";

/**
 * Poster settings a campaign theme brings along; any field may be left out.
 * Sizes and widths are in percent, as in the poster settings.
 */
export interface CampaignPosterSettings {
  fontFamily?: string;
  titleSize?: number;
  subtitleSize?: number;
  textGlow?: boolean;
  roadGlow?: boolean;
  decoration?: DecorationId;
  decorationDensity?: number;
  decorationSizeMin?: number;
  decorationSizeMax?: number;
  showBorder?: boolean;
  borderWidth?: number;
  borderFill?: BorderFillId;
}

/**
 * A campaign is a time-limited set of themes and fonts, bundled at build
 * time from a folder outside the app, one sub-folder per campaign:
 *   <base>/<id>/campaign.json  — this manifest
 *   <base>/<id>/themes.json    — the campaign's themes, same format as the app's
 */
export interface CampaignManifest {
  id: string;
  /** Shown as its theme filter and in its announcement; not translated. */
  name: string;
  /** Theme ids in display order. */
  themes: string[];
  /**
   * Font families in display order; each must be bundled with the app. The
   * first is applied with the campaign's themes.
   */
  fonts: string[];
  /** Theme new visitors start on; else the first theme. */
  defaultTheme?: string;
  /** Poster text sizes in percent (e.g. 150), applied with its themes. */
  titleSize?: number;
  subtitleSize?: number;
  /** Turn the title glow and the road glow on with its themes. */
  textGlow?: boolean;
  roadGlow?: boolean;
  /** ISO dates; outside this window the campaign hides itself. */
  startsAt?: string;
  endsAt?: string;
  /** Themes file next to campaign.json (default "themes.json"). */
  themesFile?: string;
  /**
   * Settings per theme id, on top of the campaign-wide ones above (e.g. the
   * theme's own font, decoration and border pattern).
   */
  themeSettings: Record<string, CampaignPosterSettings>;
}

function asStringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((item) => String(item ?? "").trim()).filter(Boolean)
    : [];
}

function asOptionalPercent(value: unknown): number | undefined {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

function asOptionalString(value: unknown): string | undefined {
  const text = typeof value === "string" ? value.trim() : "";
  return text || undefined;
}

function asOptionalBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

/** Keeps the fields that are known and well-formed; drops the rest. */
function parsePosterSettings(raw: unknown): CampaignPosterSettings {
  if (typeof raw !== "object" || raw === null) return {};
  const data = raw as Record<string, unknown>;
  const settings: CampaignPosterSettings = {
    fontFamily: asOptionalString(data.fontFamily),
    titleSize: asOptionalPercent(data.titleSize),
    subtitleSize: asOptionalPercent(data.subtitleSize),
    textGlow: asOptionalBoolean(data.textGlow),
    roadGlow: asOptionalBoolean(data.roadGlow),
    decoration: isDecorationId(data.decoration) ? data.decoration : undefined,
    decorationDensity: asOptionalPercent(data.decorationDensity),
    decorationSizeMin: asOptionalPercent(data.decorationSizeMin),
    decorationSizeMax: asOptionalPercent(data.decorationSizeMax),
    showBorder: asOptionalBoolean(data.showBorder),
    borderWidth: asOptionalPercent(data.borderWidth),
    borderFill: isBorderFillId(data.borderFill) ? data.borderFill : undefined,
  };
  return Object.fromEntries(
    Object.entries(settings).filter(([, value]) => value !== undefined),
  ) as CampaignPosterSettings;
}

function parseThemeSettings(raw: unknown): Record<string, CampaignPosterSettings> {
  if (typeof raw !== "object" || raw === null) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).map(([id, value]) => [
      id,
      parsePosterSettings(value),
    ]),
  );
}

/** Reads campaign.json; null when it is not usable. */
export function parseCampaignManifest(
  raw: unknown,
  id: string,
): CampaignManifest | null {
  if (typeof raw !== "object" || raw === null) return null;
  const data = raw as Record<string, unknown>;
  const themes = asStringList(data.themes);
  if (themes.length === 0) return null;

  return {
    id,
    name: asOptionalString(data.name) ?? id,
    themes,
    fonts: asStringList(data.fonts),
    defaultTheme: asOptionalString(data.defaultTheme),
    titleSize: asOptionalPercent(data.titleSize),
    subtitleSize: asOptionalPercent(data.subtitleSize),
    textGlow: data.textGlow === true,
    roadGlow: data.roadGlow === true,
    startsAt: asOptionalString(data.startsAt),
    endsAt: asOptionalString(data.endsAt),
    themesFile: asOptionalString(data.themesFile),
    themeSettings: parseThemeSettings(data.themeSettings),
  };
}

/** True inside the optional start/end window; an unreadable date is ignored. */
export function isCampaignLive(manifest: CampaignManifest, now: Date): boolean {
  const time = now.getTime();
  const starts = manifest.startsAt ? Date.parse(manifest.startsAt) : NaN;
  const ends = manifest.endsAt ? Date.parse(manifest.endsAt) : NaN;
  if (!Number.isNaN(starts) && time < starts) return false;
  if (!Number.isNaN(ends) && time >= ends) return false;
  return true;
}

/** The theme to open with: the chosen default if available, else the first. */
export function pickDefaultTheme(
  manifest: CampaignManifest,
  availableIds: string[],
): string | null {
  if (manifest.defaultTheme && availableIds.includes(manifest.defaultTheme)) {
    return manifest.defaultTheme;
  }
  return availableIds[0] ?? null;
}
