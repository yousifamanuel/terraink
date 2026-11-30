import { describe, expect, test } from "bun:test";
import { slugify, toPlainText } from "../src/shared/utils/string";
import { createPosterFilename } from "../src/features/export/infrastructure/filenameGenerator";
import {
  DEFAULT_FILE_NAME_PARTS,
  MAX_FILE_NAME_TEXT_LENGTH,
  normalizeFileNameParts,
  type FileNamePart,
} from "../src/features/export/domain/fileName";

describe("toPlainText", () => {
  test("turns accented letters into plain ones", () => {
    expect(toPlainText("Constanța")).toBe("constanta");
    expect(toPlainText("Straße Ørsted Æble Łódź")).toBe("strasse orsted aeble lodz");
  });

  test("keeps letters from other scripts", () => {
    expect(toPlainText("東京")).toBe("東京");
    expect(toPlainText("بغداد")).toBe("بغداد");
  });
});

describe("slugify", () => {
  test.each([
    ["Constanța", "constanta"],
    ["Iași", "iasi"],
    ["Galați", "galati"],
    ["Timișoara", "timisoara"],
    ["Higüey", "higuey"],
    ["Baní", "bani"],
    ["San Pedro de Macorís", "san-pedro-de-macoris"],
    ["St. John's", "st-john-s"],
    ["東京", "東京"],
    ["بغداد", "بغداد"],
  ])("%s → %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  test("returns an empty string when nothing is left", () => {
    expect(slugify("  ★ ✿ ")).toBe("");
  });
});

describe("createPosterFilename", () => {
  const date = new Date(2026, 10, 29, 14, 32, 5);
  const base = { subtitle: "Dominican Republic", date };

  test("joins title, theme, date and time by default", () => {
    expect(
      createPosterFilename({ ...base, title: "San Pedro de Macorís", themeName: "miami_night" }),
    ).toBe("san-pedro-de-macoris_miami-night_2026-11-29_1432.png");
  });

  test("uses terraink when the title leaves nothing", () => {
    expect(
      createPosterFilename({ ...base, title: "", themeName: "carrara", extension: "pdf" }),
    ).toBe("terraink_carrara_2026-11-29_1432.pdf");
  });

  test("keeps other scripts in the name", () => {
    expect(
      createPosterFilename({ ...base, title: "بغداد", themeName: "carrara", extension: "svg" }),
    ).toBe("بغداد_carrara_2026-11-29_1432.svg");
  });

  test("follows the chosen parts and order, with own text", () => {
    const parts: FileNamePart[] = [
      { kind: "field", field: "date", on: true },
      { kind: "text", id: "a", text: "Gift for Mom!", on: true },
      { kind: "field", field: "subtitle", on: true },
      { kind: "field", field: "title", on: true },
      { kind: "field", field: "theme", on: false },
      { kind: "text", id: "b", text: "  ", on: true },
      { kind: "text", id: "c", text: "draft", on: false },
    ];
    expect(
      createPosterFilename({ ...base, title: "Baní", themeName: "carrara", parts }),
    ).toBe("2026-11-29_gift-for-mom_dominican-republic_bani.png");
  });

  test("uses terraink when every part is off", () => {
    const parts = DEFAULT_FILE_NAME_PARTS.map((part) => ({ ...part, on: false }));
    expect(createPosterFilename({ ...base, title: "Baní", themeName: "carrara", parts })).toBe(
      "terraink.png",
    );
  });
});

describe("normalizeFileNameParts", () => {
  test("falls back to the default for bad data", () => {
    expect(normalizeFileNameParts("nope")).toEqual([...DEFAULT_FILE_NAME_PARTS]);
  });

  test("drops unknown and repeated parts, adds missing ones turned off", () => {
    expect(
      normalizeFileNameParts([
        { kind: "field", field: "time", on: true },
        { kind: "field", field: "time", on: false },
        { kind: "field", field: "weather", on: true },
        { kind: "text", id: "a", text: "x".repeat(50) },
      ]),
    ).toEqual([
      { kind: "field", field: "time", on: true },
      { kind: "text", id: "a", text: "x".repeat(MAX_FILE_NAME_TEXT_LENGTH), on: true },
      { kind: "field", field: "title", on: false },
      { kind: "field", field: "subtitle", on: false },
      { kind: "field", field: "theme", on: false },
      { kind: "field", field: "date", on: false },
    ]);
  });
});
