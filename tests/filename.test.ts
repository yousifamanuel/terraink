import { describe, expect, test } from "bun:test";
import { slugify, toPlainText } from "../src/shared/utils/string";
import { createPosterFilename } from "../src/features/export/infrastructure/filenameGenerator";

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

  test("joins title, theme, date and time", () => {
    expect(createPosterFilename("San Pedro de Macorís", "miami_night", "png", date)).toBe(
      "san-pedro-de-macoris_miami-night_2026-11-29_1432.png",
    );
  });

  test("uses terraink when the title leaves nothing", () => {
    expect(createPosterFilename("", "carrara", "pdf", date)).toBe(
      "terraink_carrara_2026-11-29_1432.pdf",
    );
  });

  test("keeps other scripts in the name", () => {
    expect(createPosterFilename("بغداد", "carrara", "svg", date)).toBe(
      "بغداد_carrara_2026-11-29_1432.svg",
    );
  });
});
