import { useCallback, useMemo, useState } from "react";
import {
  createPosterFilename,
  loadFileNameParts,
  saveFileNameParts,
} from "@/core/services";
import {
  DEFAULT_FILE_NAME_PARTS,
  isDefaultFileNameParts,
  resolveFileThemeName,
  type FileNamePart,
} from "@/features/export/domain/fileName";
import { resolvePosterNames } from "@/features/poster/domain/posterNames";
import { usePosterContext } from "@/features/poster/ui/PosterContext";

/** The parts of the export file name, saved on this device, plus a live example. */
export function useFileNameParts() {
  const { state } = usePosterContext();
  const { form } = state;
  const [parts, setPartsState] = useState<FileNamePart[]>(loadFileNameParts);

  const setParts = useCallback((next: FileNamePart[]) => {
    saveFileNameParts(next);
    setPartsState(next);
  }, []);

  const resetParts = useCallback(
    () => setParts([...DEFAULT_FILE_NAME_PARTS]),
    [setParts],
  );

  const preview = useMemo(() => {
    const posterNames = resolvePosterNames({
      city: form.displayCity,
      country: form.displayCountry,
      continent: form.displayContinent,
      location: form.location,
      customTitle: form.posterTitle,
      customSubtitle: form.posterSubtitle,
      overrides: state.displayNameOverrides,
      zoom: state.mapZoom,
    });
    return createPosterFilename({
      ...posterNames,
      themeName: resolveFileThemeName(form.theme, state.savedThemes),
      parts,
    });
  }, [form, state.displayNameOverrides, state.mapZoom, state.savedThemes, parts]);

  return {
    parts,
    setParts,
    resetParts,
    isDefault: isDefaultFileNameParts(parts),
    preview,
  };
}
