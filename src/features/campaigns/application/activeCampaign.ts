import { useSyncExternalStore } from "react";
import type { FontOption } from "@/core/config";
import {
  ensureFont,
  getTheme,
  loadBundledCampaigns,
  loadCampaignChoice,
  registerThemes,
  saveCampaignChoice,
} from "@/core/services";
import type { PosterForm } from "@/features/poster/application/posterReducer";
import type { ThemeOption } from "@/features/theme/domain/types";
import { setStartAppTheme } from "@/features/appTheme/application/useAppTheme";
import {
  isCampaignLive,
  parseCampaignManifest,
  pickDefaultTheme,
  type CampaignPosterSettings,
} from "../domain/types";

export interface Campaign {
  id: string;
  /** Shown as is (e.g. in the theme filter); not translated. */
  name: string;
  /** Its theme ids, in display order. */
  themeIds: string[];
  /** Its fonts; the first is applied with its themes. */
  fonts: string[];
  defaultThemeId: string;
  /** Inside its start/end dates (it turns on by itself only then). */
  live: boolean;
  /** Campaign-wide settings, and the extra ones per theme. */
  settings: CampaignPosterSettings;
  themeSettings: Record<string, CampaignPosterSettings>;
  /** Colors of the main theme, for the announcement. */
  colors: { bg: string; text: string; accent: string };
  /** Background color of each theme, for its card in the Effects tab. */
  swatches: string[];
}

/**
 * Every bundled campaign that is usable, in VITE_CAMPAIGNS order. Their
 * themes are registered right away; the list only shows the active one's.
 */
function loadCampaigns(): Campaign[] {
  const now = new Date();
  const result: Campaign[] = [];
  for (const bundled of loadBundledCampaigns()) {
    const manifest = parseCampaignManifest(bundled.manifest, bundled.id);
    if (!manifest) continue;

    const registered = new Set(registerThemes(bundled.themes).map((option) => option.id));
    const themeIds = manifest.themes.filter((id) => registered.has(id));
    const defaultThemeId = pickDefaultTheme(manifest, themeIds);
    if (!defaultThemeId) continue;

    const mainTheme = getTheme(defaultThemeId);
    result.push({
      id: manifest.id,
      name: manifest.name,
      themeIds,
      fonts: manifest.fonts,
      defaultThemeId,
      live: isCampaignLive(manifest, now),
      settings: {
        ...(manifest.fonts[0] ? { fontFamily: manifest.fonts[0] } : {}),
        ...(manifest.titleSize ? { titleSize: manifest.titleSize } : {}),
        ...(manifest.subtitleSize ? { subtitleSize: manifest.subtitleSize } : {}),
        ...(manifest.textGlow ? { textGlow: true } : {}),
        ...(manifest.roadGlow ? { roadGlow: true } : {}),
      },
      themeSettings: manifest.themeSettings,
      colors: {
        bg: mainTheme.ui.bg,
        text: mainTheme.ui.text,
        accent: mainTheme.map.roads.major,
      },
      swatches: themeIds.map((id) => getTheme(id).ui.bg),
    });
  }
  return result;
}

const campaigns = loadCampaigns();

/**
 * The visitor's own choice wins (while that campaign is still bundled);
 * otherwise the first campaign inside its dates that they didn't turn off.
 */
function pickStartCampaign(): string | null {
  const choice = loadCampaignChoice();
  if (choice.on && campaigns.some((campaign) => campaign.id === choice.on)) return choice.on;
  return (
    campaigns.find((campaign) => campaign.live && !choice.off.includes(campaign.id))?.id ?? null
  );
}

let activeId = pickStartCampaign();
const listeners = new Set<() => void>();

const startCampaign = campaigns.find((campaign) => campaign.id === activeId) ?? null;
// The app starts in the main theme's look (if it offers one).
if (startCampaign) setStartAppTheme(startCampaign.defaultThemeId);
// Its fonts start loading early, so its themes open in the right font.
if (startCampaign?.fonts[0]) void ensureFont(startCampaign.fonts[0]).catch(() => undefined);

/** All bundled campaigns, for the Effects tab. */
export function getCampaigns(): Campaign[] {
  return campaigns;
}

/** The campaign that is on, or null. */
export function getCampaign(): Campaign | null {
  return campaigns.find((campaign) => campaign.id === activeId) ?? null;
}

/**
 * Turns a campaign on (one at a time) or all off, and remembers the choice.
 * The caller moves the poster into or out of its themes.
 */
export function setActiveCampaign(id: string | null): void {
  const previous = activeId;
  if (previous === id) return;
  activeId = id;
  const choice = loadCampaignChoice();
  const off = new Set(choice.off);
  if (id) off.delete(id);
  if (previous) off.add(previous);
  saveCampaignChoice({ on: id, off: [...off] });
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The campaign that is on; re-renders when it changes. */
export function useActiveCampaign(): Campaign | null {
  const id = useSyncExternalStore(subscribe, () => activeId);
  return campaigns.find((campaign) => campaign.id === id) ?? null;
}

/** Whether the theme belongs to the campaign that is on. */
export function isCampaignTheme(themeId: string): boolean {
  return Boolean(getCampaign()?.themeIds.includes(themeId));
}

/** Themes of campaigns that are off stay out of the theme list. */
export function visibleThemeOptions(options: ThemeOption[]): ThemeOption[] {
  const active = getCampaign();
  const hidden = new Set(
    campaigns.filter((campaign) => campaign !== active).flatMap((campaign) => campaign.themeIds),
  );
  return options.filter((option) => !hidden.has(option.id));
}

/**
 * The font list with the active campaign's fonts first, right after the
 * default option (each font listed once).
 */
export function withCampaignFonts(options: FontOption[]): FontOption[] {
  const families = getCampaign()?.fonts ?? [];
  if (families.length === 0) return options;
  const head = options[0]?.value === "" ? [options[0]] : [];
  const rest = options.slice(head.length);
  const campaignOptions = families.map(
    (family) => rest.find((option) => option.value === family) ?? { value: family, label: family },
  );
  const others = rest.filter((option) => !families.includes(option.value));
  return [...head, ...campaignOptions, ...others];
}

/** The active campaign as an extra theme filter group, selected first. */
export function campaignThemeGroup() {
  const campaign = getCampaign();
  if (!campaign) return null;
  return {
    id: `campaign:${campaign.id}`,
    label: campaign.name,
    color: campaign.colors.accent,
    themeIds: campaign.themeIds,
  };
}

/** Poster settings a campaign theme can bring along. */
export type CampaignText = Pick<
  PosterForm,
  | "fontFamily"
  | "titleSize"
  | "subtitleSize"
  | "textGlow"
  | "roadGlow"
  | "decoration"
  | "decorationDensity"
  | "decorationSizeMin"
  | "decorationSizeMax"
  | "showBorder"
  | "borderWidth"
  | "borderFill"
>;

const CAMPAIGN_FIELDS: (keyof CampaignText)[] = [
  "fontFamily",
  "titleSize",
  "subtitleSize",
  "textGlow",
  "roadGlow",
  "decoration",
  "decorationDensity",
  "decorationSizeMin",
  "decorationSizeMax",
  "showBorder",
  "borderWidth",
  "borderFill",
];

/** Settings as poster form values (numbers become strings). */
function toFormFields(settings: CampaignPosterSettings): Partial<CampaignText> {
  const fields: Partial<Record<keyof CampaignText, unknown>> = {};
  for (const key of CAMPAIGN_FIELDS) {
    const value = settings[key];
    if (value === undefined) continue;
    fields[key] = typeof value === "number" ? String(value) : value;
  }
  return fields as Partial<CampaignText>;
}

/** What the theme sets: the campaign's settings, then the theme's own. */
function settingsForTheme(themeId: string): Partial<CampaignText> {
  const campaign = getCampaign();
  if (!campaign || !campaign.themeIds.includes(themeId)) return {};
  return toFormFields({ ...campaign.settings, ...campaign.themeSettings[themeId] });
}

// Settings and theme from before the campaign's themes were entered, and
// what the current campaign theme set; null while a normal theme is in use.
let entered: {
  before: CampaignText;
  theme: string;
  applied: Partial<CampaignText>;
} | null = null;

function snapshot(form: PosterForm): CampaignText {
  return Object.fromEntries(CAMPAIGN_FIELDS.map((key) => [key, form[key]])) as CampaignText;
}

/** Fields the visitor left as the campaign set them go back to before. */
function restoreUnchanged(
  form: PosterForm,
  applied: Partial<CampaignText>,
  before: CampaignText,
  keep: Partial<CampaignText> = {},
): Partial<CampaignText> {
  const restore: Partial<Record<keyof CampaignText, unknown>> = {};
  for (const key of Object.keys(applied) as (keyof CampaignText)[]) {
    if (key in keep) continue;
    if (form[key] === applied[key]) restore[key] = before[key];
  }
  return restore as Partial<CampaignText>;
}

/**
 * The poster moves to another theme: returns the fields to set. Entering
 * the campaign's themes applies their settings, moving between them swaps
 * one theme's settings for the next, and leaving puts the old ones back.
 * A field the visitor changed in the meantime keeps their value.
 */
export function campaignFieldsForTheme(
  form: PosterForm,
  nextTheme: string,
  previousTheme: string,
): Partial<CampaignText> {
  const target = settingsForTheme(nextTheme);
  const isIn = isCampaignTheme(nextTheme);
  if (!isIn) {
    if (!entered) return {};
    const restore = restoreUnchanged(form, entered.applied, entered.before);
    entered = null;
    return restore;
  }
  if (!entered) {
    entered = { before: snapshot(form), theme: previousTheme, applied: {} };
  }
  const restore = restoreUnchanged(form, entered.applied, entered.before, target);
  entered.applied = target;
  return { ...restore, ...target };
}

/**
 * The theme in use before the campaign's themes were entered, if any. Null
 * when that was a campaign theme too (e.g. saved as the default).
 */
export function themeBeforeCampaign(): string | null {
  const theme = entered?.theme;
  if (!theme || campaigns.some((campaign) => campaign.themeIds.includes(theme))) return null;
  return theme;
}

/**
 * The start form: while a campaign is on, the poster opens on its main theme
 * with its settings, also over saved defaults. Those come back when the
 * campaign is turned off. A saved theme of the campaign itself is kept.
 */
export function applyCampaignStart(form: PosterForm): PosterForm {
  const campaign = getCampaign();
  if (!campaign) return form;
  const theme = isCampaignTheme(form.theme) ? form.theme : campaign.defaultThemeId;
  return { ...form, theme, ...campaignFieldsForTheme(form, theme, form.theme) };
}
