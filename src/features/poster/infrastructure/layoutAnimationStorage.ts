/**
 * Whether the poster animates when its layout changes (on unless turned
 * off). A fixed key, so the choice survives app updates.
 */
const STORAGE_KEY = "terraink:layout-animation-off";

export function loadLayoutAnimationEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "1";
  } catch {
    return true;
  }
}

export function saveLayoutAnimationEnabled(enabled: boolean): void {
  try {
    if (enabled) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Storage blocked (private mode): the animation stays on.
  }
}
