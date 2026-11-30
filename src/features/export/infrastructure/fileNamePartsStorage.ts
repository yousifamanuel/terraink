import {
  DEFAULT_FILE_NAME_PARTS,
  isDefaultFileNameParts,
  normalizeFileNameParts,
  type FileNamePart,
} from "@/features/export/domain/fileName";

/** A fixed key (no app version in it), so the choice survives app updates. */
const STORAGE_KEY = "terraink:file-name-parts";

export function loadFileNameParts(): FileNamePart[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT_FILE_NAME_PARTS];
    return normalizeFileNameParts(JSON.parse(raw));
  } catch {
    return [...DEFAULT_FILE_NAME_PARTS];
  }
}

export function saveFileNameParts(parts: readonly FileNamePart[]): void {
  try {
    if (isDefaultFileNameParts(parts)) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parts));
  } catch {
    // Storage blocked (private mode): the default name is used next time.
  }
}
