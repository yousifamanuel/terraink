/** Poster values that can go into an export file name. */
export type FileNameField = "title" | "subtitle" | "theme" | "date" | "time";

/** One chip of the file name: a poster value or the user's own text, each on or off. */
export type FileNamePart =
  | { kind: "field"; field: FileNameField; on: boolean }
  | { kind: "text"; id: string; text: string; on: boolean };

export const FILE_NAME_FIELDS: readonly FileNameField[] = [
  "title",
  "subtitle",
  "theme",
  "date",
  "time",
];

/** title_theme_date_time, as file names were before this setting. */
export const DEFAULT_FILE_NAME_PARTS: readonly FileNamePart[] = [
  { kind: "field", field: "title", on: true },
  { kind: "field", field: "subtitle", on: false },
  { kind: "field", field: "theme", on: true },
  { kind: "field", field: "date", on: true },
  { kind: "field", field: "time", on: true },
];

export const MAX_FILE_NAME_TEXT_LENGTH = 30;
export const MAX_FILE_NAME_TEXT_PARTS = 5;

function isField(value: unknown): value is FileNameField {
  return FILE_NAME_FIELDS.includes(value as FileNameField);
}

/**
 * Cleans stored parts: drops unknown entries, keeps every poster value once
 * (missing ones are added at the end, turned off) and limits the own texts.
 */
export function normalizeFileNameParts(value: unknown): FileNamePart[] {
  if (!Array.isArray(value)) return [...DEFAULT_FILE_NAME_PARTS];

  const parts: FileNamePart[] = [];
  const seenFields = new Set<FileNameField>();
  const seenIds = new Set<string>();
  let textCount = 0;

  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    if (item.kind === "field" && isField(item.field) && !seenFields.has(item.field)) {
      seenFields.add(item.field);
      parts.push({ kind: "field", field: item.field, on: item.on === true });
    } else if (
      item.kind === "text" &&
      typeof item.id === "string" &&
      typeof item.text === "string" &&
      item.text.trim() !== "" &&
      !seenIds.has(item.id) &&
      textCount < MAX_FILE_NAME_TEXT_PARTS
    ) {
      seenIds.add(item.id);
      textCount += 1;
      parts.push({
        kind: "text",
        id: item.id,
        text: item.text.slice(0, MAX_FILE_NAME_TEXT_LENGTH),
        on: item.on !== false,
      });
    }
  }

  for (const field of FILE_NAME_FIELDS) {
    if (!seenFields.has(field)) parts.push({ kind: "field", field, on: false });
  }
  return parts;
}

export function isDefaultFileNameParts(parts: readonly FileNamePart[]): boolean {
  return (
    parts.length === DEFAULT_FILE_NAME_PARTS.length &&
    parts.every((part, index) => {
      const base = DEFAULT_FILE_NAME_PARTS[index];
      return (
        part.kind === "field" &&
        base.kind === "field" &&
        part.field === base.field &&
        part.on === base.on
      );
    })
  );
}

/** Moves the part at `from` to `to`, shifting the parts in between. */
export function moveFileNamePart(
  parts: readonly FileNamePart[],
  from: number,
  to: number,
): FileNamePart[] {
  const next = [...parts];
  const [moved] = next.splice(from, 1);
  if (moved) next.splice(to, 0, moved);
  return next;
}

/** A saved theme is named by its name ("miami-night-2"), not its id. */
export function resolveFileThemeName(
  themeId: string,
  savedThemes: readonly { id: string; name: string }[],
): string {
  return savedThemes.find((theme) => theme.id === themeId)?.name ?? themeId;
}
