// Makes the theme card colors before any test loads the themes. Runs the
// script in its own process so this test run sees the new file.
import { spawnSync } from "bun";

const result = spawnSync(["bun", "scripts/theme-preview.ts"], {
  cwd: `${import.meta.dir}/..`,
  stdout: "inherit",
  stderr: "inherit",
});
if (!result.success) throw new Error("scripts/theme-preview.ts failed");
