// Works out the colors each theme card shows and saves them to
// src/data/themePreviews.generated.json (not checked in), so the app doesn't
// work them out on every visit. It runs by itself when the dev server or a
// build starts, before the type check and before tests (bunfig.toml), and
// again in dev whenever themes.json changes.
//   bun scripts/theme-preview.ts
//
// How the 5 card colors are chosen (src/features/theme/domain/previewColors.ts).
// Everything is worked out from the theme's own colors; no theme is special-cased.
//
// 1. Candidates, most important first (roughly by how much of the poster
//    they cover): land, water, major roads, parks, buildings, text, mid
//    roads, landcover, rail, minor roads, aeroway, paths.
// 2. Pick distinct colors: walk the candidates and keep a color only if it
//    looks clearly different (CIELAB distance >= 12) from those already
//    kept. Stop at 5.
// 3. Fill up: if fewer than 5 were kept, add the remaining candidates that
//    differ most from the kept ones (so a card may show two shades of one
//    color).
// 4. Order on the card:
//    a. Sort dark to light, left to right.
//    b. Score how much each color stands out: its chroma compared with the
//       others' median chroma, plus how far its hue is from the nearest
//       other hue (grays and near-blacks have no hue).
//    c. If the top score is high enough, that color moves to the second
//       place. Otherwise the card stays a plain dark-to-light gradient.
//    d. If another color has a clearly different hue (>= 50 degrees from
//       every other hue), it moves to the far right.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(
  new URL("../src/data/themePreviews.generated.json", import.meta.url),
);

// The theme code reads this file, so it must exist before it is loaded.
if (!existsSync(OUT)) writeFileSync(OUT, "{}\n");

const { themeOptions } =
  await import("../src/features/theme/infrastructure/themeRepository");
const { pickPreviewColors } =
  await import("../src/features/theme/domain/previewColors");

const previews = Object.fromEntries(
  themeOptions.map((theme) => [theme.id, pickPreviewColors(theme.palette)]),
);
const json = `${JSON.stringify(previews, null, 2)}\n`;
if (readFileSync(OUT, "utf8") !== json) writeFileSync(OUT, json);
