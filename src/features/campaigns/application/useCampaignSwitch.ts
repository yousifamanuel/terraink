import { useCallback, useSyncExternalStore } from "react";
import { isCampaignTabSeen, markCampaignTabSeen } from "@/core/services";
import { DEFAULT_FORM, usePosterContext } from "@/features/poster/ui/PosterContext";
import {
  getCampaign,
  getCampaigns,
  isCampaignTheme,
  setActiveCampaign,
  themeBeforeCampaign,
  useActiveCampaign,
  type Campaign,
} from "./activeCampaign";

/**
 * Turning a campaign on opens its main theme (with its font, decoration and
 * border); turning it off goes back to the theme from before.
 */
export function useCampaignSwitch() {
  const { state, dispatch } = usePosterContext();
  const active = useActiveCampaign();
  const currentTheme = state.form.theme;

  const turnOn = useCallback(
    (campaign: Campaign) => {
      setActiveCampaign(campaign.id);
      dispatch({ type: "SET_THEME", themeId: campaign.defaultThemeId });
    },
    [dispatch],
  );

  const turnOff = useCallback(() => {
    const wasInside = isCampaignTheme(currentTheme);
    setActiveCampaign(null);
    if (wasInside) {
      dispatch({ type: "SET_THEME", themeId: themeBeforeCampaign() ?? DEFAULT_FORM.theme });
    }
  }, [currentTheme, dispatch]);

  const setOn = useCallback(
    (campaign: Campaign, on: boolean) => {
      if (on) turnOn(campaign);
      else if (getCampaign()?.id === campaign.id) turnOff();
    },
    [turnOn, turnOff],
  );

  return { campaigns: getCampaigns(), active, setOn };
}

/* ── "New" dot on the Effects tab ── */

const dotListeners = new Set<() => void>();
let unseenCount = countUnseen();

function countUnseen(): number {
  return getCampaigns().filter((campaign) => campaign.live && !isCampaignTabSeen(campaign.id))
    .length;
}

/** Campaigns inside their dates the visitor hasn't seen in the Effects tab. */
export function useUnseenCampaignCount(): number {
  return useSyncExternalStore(
    (listener) => {
      dotListeners.add(listener);
      return () => dotListeners.delete(listener);
    },
    () => unseenCount,
  );
}

/** The Effects tab was opened: its campaigns count as seen. */
export function markCampaignsSeenInTab(): void {
  if (unseenCount === 0) return;
  for (const campaign of getCampaigns()) markCampaignTabSeen(campaign.id);
  unseenCount = 0;
  dotListeners.forEach((listener) => listener());
}
