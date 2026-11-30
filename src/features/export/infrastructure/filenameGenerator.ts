import { slugify } from "@/shared/utils/string";
import {
  DEFAULT_FILE_NAME_PARTS,
  type FileNameField,
  type FileNamePart,
} from "@/features/export/domain/fileName";

/** Used when the chosen parts leave nothing for the file name. */
const FALLBACK_NAME = "terraink";

const pad = (value: number) => String(value).padStart(2, "0");

function normalizeExtension(value: string | undefined): string {
  const trimmed = String(value ?? "png")
    .trim()
    .toLowerCase();
  return trimmed || "png";
}

export interface PosterFilenameInput {
  title: string;
  subtitle: string;
  themeName: string;
  /** Which parts go into the name, in order. */
  parts?: readonly FileNamePart[];
  extension?: string;
  date?: Date;
}

/**
 * File name for an export, built from the chosen parts. By default:
 * <title>_<theme>_<YYYY-MM-DD>_<HHMM>.<ext>.
 * Dashes join words inside a part, underscores separate the parts.
 */
export function createPosterFilename({
  title,
  subtitle,
  themeName,
  parts = DEFAULT_FILE_NAME_PARTS,
  extension = "png",
  date = new Date(),
}: PosterFilenameInput): string {
  const values: Record<FileNameField, string> = {
    title: slugify(title) || FALLBACK_NAME,
    subtitle: slugify(subtitle),
    theme: slugify(themeName),
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}${pad(date.getMinutes())}`,
  };

  const pieces = parts
    .map((part) => {
      if (!part.on) return "";
      return part.kind === "text" ? slugify(part.text) : values[part.field];
    })
    .filter(Boolean);

  const name = pieces.length > 0 ? pieces.join("_") : FALLBACK_NAME;
  return `${name}.${normalizeExtension(extension)}`;
}
