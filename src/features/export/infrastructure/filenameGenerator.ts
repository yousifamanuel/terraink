import { slugify } from "@/shared/utils/string";

/** Used when the title leaves nothing for the file name. */
const FALLBACK_NAME = "terraink";

const pad = (value: number) => String(value).padStart(2, "0");

/** "2026-11-29_1432": date and time of the export, to the minute. */
function createTimestamp(date: Date): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}_${pad(date.getHours())}${pad(date.getMinutes())}`;
}

function normalizeExtension(value: string | undefined): string {
  const trimmed = String(value ?? "png")
    .trim()
    .toLowerCase();
  return trimmed || "png";
}

/**
 * File name for an export: <title>_<theme>_<YYYY-MM-DD>_<HHMM>.<ext>.
 * Dashes join words inside a part, underscores separate the parts.
 */
export function createPosterFilename(
  title: string,
  themeName: string,
  extension = "png",
  date: Date = new Date(),
): string {
  const titleSlug = slugify(title) || FALLBACK_NAME;
  const parts = [titleSlug, slugify(themeName), createTimestamp(date)].filter(Boolean);
  return `${parts.join("_")}.${normalizeExtension(extension)}`;
}
