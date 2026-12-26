import { useCallback, useState } from "react";
import {
  loadLayoutAnimationEnabled,
  saveLayoutAnimationEnabled,
} from "@/core/services";

/** The Settings switch for animating a layout change. */
export function useLayoutAnimationPref() {
  const [enabled, setEnabledState] = useState(loadLayoutAnimationEnabled);

  const setEnabled = useCallback((value: boolean) => {
    saveLayoutAnimationEnabled(value);
    setEnabledState(value);
  }, []);

  return { enabled, setEnabled };
}
