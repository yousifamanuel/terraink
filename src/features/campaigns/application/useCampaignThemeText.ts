import { useEffect, useRef, type Dispatch } from "react";
import { ensureFont } from "@/core/services";
import type { PosterAction, PosterForm } from "@/features/poster/application/posterReducer";
import { campaignFieldsForTheme, type CampaignText } from "./activeCampaign";

// Only the newest font request applies, so quick switches can't end on an
// older font that finished loading late.
let latestFontRequest = 0;

/**
 * Sets the fields; the font only once its files are loaded, as the poster
 * text is drawn on a canvas for exports and would keep the fallback.
 */
function applyFields(fields: Partial<CampaignText>, dispatch: Dispatch<PosterAction>) {
  const { fontFamily, ...rest } = fields;
  if (Object.keys(rest).length > 0) dispatch({ type: "SET_FORM_FIELDS", fields: rest });
  if (fontFamily === undefined) return;
  const request = ++latestFontRequest;
  const apply = () => {
    if (request !== latestFontRequest) return;
    dispatch({ type: "SET_FIELD", name: "fontFamily", value: fontFamily });
  };
  if (!fontFamily) apply();
  else void ensureFont(fontFamily).then(apply, apply);
}

/**
 * Moving into, between or out of the active campaign's themes applies their
 * font, sizes, glow, decoration and border, or puts the previous ones back.
 */
export function useCampaignThemeText(form: PosterForm, dispatch: Dispatch<PosterAction>): void {
  const previousTheme = useRef(form.theme);

  useEffect(() => {
    const was = previousTheme.current;
    if (was === form.theme) return;
    previousTheme.current = form.theme;
    const fields = campaignFieldsForTheme(form, form.theme, was);
    if (Object.keys(fields).length > 0) applyFields(fields, dispatch);
    // Only theme changes matter; the other fields are read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.theme, dispatch]);
}
