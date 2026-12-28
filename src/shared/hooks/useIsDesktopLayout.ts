import { useSyncExternalStore } from "react";

/** Same query as the desktop breakpoint in `styles/desktop.css`. */
const DESKTOP_QUERY = "(min-width: 769px) and (hover: hover) and (pointer: fine)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the desktop layout is showing (right from the first render). */
export function useIsDesktopLayout(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
  );
}
