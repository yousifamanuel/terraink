const keyFor = (id: string) => `terraink:campaign-seen:${id}`;

/** Whether this visitor already saw the campaign's announcement. */
export function isCampaignSeen(id: string): boolean {
  try {
    return window.localStorage.getItem(keyFor(id)) === "1";
  } catch {
    return false;
  }
}

export function markCampaignSeen(id: string): void {
  try {
    window.localStorage.setItem(keyFor(id), "1");
  } catch {
    // Storage blocked (private mode): it shows again next visit.
  }
}

const CHOICE_KEY = "terraink:campaign-choice";
const tabKeyFor = (id: string) => `terraink:campaign-tab-seen:${id}`;

/** Campaigns the visitor turned on (at most one) or off themselves. */
export interface CampaignChoice {
  on: string | null;
  off: string[];
}

export function loadCampaignChoice(): CampaignChoice {
  try {
    const raw = JSON.parse(window.localStorage.getItem(CHOICE_KEY) ?? "null");
    return {
      on: typeof raw?.on === "string" ? raw.on : null,
      off: Array.isArray(raw?.off) ? raw.off.filter((id: unknown) => typeof id === "string") : [],
    };
  } catch {
    return { on: null, off: [] };
  }
}

export function saveCampaignChoice(choice: CampaignChoice): void {
  try {
    window.localStorage.setItem(CHOICE_KEY, JSON.stringify(choice));
  } catch {
    // Storage blocked (private mode): the choice lasts for this visit.
  }
}

/** Whether the visitor already saw the campaign in the Effects tab. */
export function isCampaignTabSeen(id: string): boolean {
  try {
    return window.localStorage.getItem(tabKeyFor(id)) === "1";
  } catch {
    return false;
  }
}

export function markCampaignTabSeen(id: string): void {
  try {
    window.localStorage.setItem(tabKeyFor(id), "1");
  } catch {
    // Storage blocked: the dot shows again next visit.
  }
}
