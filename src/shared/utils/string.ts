/** Letters that `normalize` does not split into a plain letter and a mark. */
const SPECIAL_LETTERS: Record<string, string> = {
  ß: "ss",
  ø: "o",
  æ: "ae",
  œ: "oe",
  ł: "l",
  đ: "d",
  ı: "i",
  þ: "th",
};

/**
 * Turns accented letters into plain ones and lowercases the text.
 * Letters from other scripts stay as they are.
 * Example: "Constanța" → "constanta", "東京" (Tokyo) and "بغداد" (Baghdad) stay unchanged.
 */
export function toPlainText(value: string): string {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[ßøæœłđıþ]/g, (letter) => SPECIAL_LETTERS[letter] ?? letter);
}

/**
 * Text for a file name: plain letters and numbers (any script), everything
 * else becomes "-". Returns "" when nothing is left.
 * Example: "San Pedro de Macorís" → "san-pedro-de-macoris".
 */
export function slugify(value: string): string {
  return toPlainText(value)
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}
