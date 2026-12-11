import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import fs from "fs";
import { execFileSync } from "child_process";

const packageJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "package.json"), "utf8"),
);
const appVersion = String(packageJson.version ?? "0.0.0");
const MAPLIBRE_DEP_PACKAGES = new Set([
  "earcut",
  "gl-matrix",
  "kdbush",
  "murmurhash-js",
  "pbf",
  "potpack",
  "quickselect",
  "supercluster",
  "tinyqueue",
]);

function getPackageName(id) {
  const nodeModulesMatch = id.match(/[\\/]node_modules[\\/](.*)$/);
  if (!nodeModulesMatch || !nodeModulesMatch[1]) return null;

  const modulePath = nodeModulesMatch[1];
  const parts = modulePath.split(/[\\/]/);
  if (parts.length === 0) return null;

  if (parts[0].startsWith("@") && parts.length > 1) {
    return `${parts[0]}/${parts[1]}`;
  }

  return parts[0];
}

/**
 * Makes the theme card colors (src/data/themePreviews.generated.json) when
 * the dev server or a build starts, and again in dev when themes.json
 * changes. See scripts/theme-preview.ts.
 */
function themePreviewsPlugin() {
  const run = () =>
    execFileSync("bun", ["scripts/theme-preview.ts"], {
      cwd: __dirname,
      stdio: "inherit",
    });
  return {
    name: "theme-previews",
    buildStart: run,
    handleHotUpdate({ file }) {
      if (file.endsWith(path.join("src", "data", "themes.json"))) run();
    },
  };
}

/**
 * Wires up AdSense: the account meta tag in index.html, and the ads.txt
 * seller line that authorises Google to sell this site's inventory.
 *
 * The ad script itself is added by the app (core/ads) once the startup
 * window closes, so nothing loads behind it. The meta tag keeps the site
 * verified for AdSense. Emitted from here so an unset client ID omits it
 * entirely instead of leaving a literal %VITE_…% placeholder.
 */
function adsensePlugin() {
  const SCRIPT_MARKER = "<!-- adsense-script -->";

  let resolvedConfig;

  return {
    name: "adsense",
    configResolved(config) {
      resolvedConfig = config;
    },
    transformIndexHtml(html) {
      const client = String(
        resolvedConfig.env.VITE_ADSENSE_AD_CLIENT ?? "",
      ).trim();
      return html.replace(
        SCRIPT_MARKER,
        client
          ? `<meta name="google-adsense-account" content="${client}" />`
          : "",
      );
    },
    closeBundle() {
      const publisherId = String(
        resolvedConfig.env.VITE_ADSENSE_PUBLISHER_ID ?? "",
      ).trim();
      if (!publisherId) {
        console.warn(
          "[adsense] VITE_ADSENSE_PUBLISHER_ID is not set — skipping ads.txt",
        );
        return;
      }
      const outDir = path.resolve(
        resolvedConfig.root,
        resolvedConfig.build.outDir,
      );
      fs.writeFileSync(
        path.join(outDir, "ads.txt"),
        `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0\n`,
        "utf8",
      );
      console.log("[adsense] wrote ads.txt");
    },
  };
}

/**
 * Renders the legal markdown docs from the meta repo into standalone HTML
 * pages at /privacy and /imprint (served from disk in builds, on demand in dev).
 *
 * The in-app modal fetches the same markdown live, so users always see the
 * current text; these static pages exist so the policies have a real,
 * crawlable URL — ad networks require the privacy policy to be linked from
 * the homepage, and a JS-only modal is invisible to their reviewers.
 */
function legalPagesPlugin() {
  const DOCS = [
    { slug: "privacy", envVar: "VITE_PRIVACY_URL", title: "Privacy Policy" },
    { slug: "imprint", envVar: "VITE_LEGAL_NOTICE_URL", title: "Imprint" },
    {
      slug: "privacy-app",
      envVar: "VITE_PRIVACY_APP_URL",
      title: "App Privacy Policy",
    },
  ];

  let resolvedConfig;
  let renderMarkdown;

  const pageTemplate = (title, body) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} – Terraink</title>
    <link rel="icon" type="image/svg+xml" href="/assets/logo.svg" />
    <style>
      body {
        margin: 0;
        padding: 40px 20px 64px;
        background: #0a1824;
        color: rgba(214, 228, 240, 0.92);
        font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
        line-height: 1.6;
      }
      main { max-width: 720px; margin: 0 auto; }
      h1, h2, h3 { color: #fff; line-height: 1.25; margin: 1.4em 0 0.5em; }
      h1 { font-size: 1.6rem; }
      h2 { font-size: 1.2rem; }
      h3 { font-size: 1.05rem; }
      main > :first-child { margin-top: 0; }
      a { color: #7fb4e6; word-break: break-word; }
      ul, ol { padding-left: 1.4em; }
      hr { border: none; border-top: 1px solid rgba(151, 183, 207, 0.22); margin: 1.6em 0; }
      code { background: rgba(151, 183, 207, 0.14); padding: 0.1em 0.35em; border-radius: 4px; }
      .back-link { display: inline-block; margin-bottom: 28px; font-size: 0.9rem; }
    </style>
  </head>
  <body>
    <main>
      <a class="back-link" href="/">&larr; Back to Terraink</a>
${body}
    </main>
  </body>
</html>
`;

  async function buildPage(doc) {
    const url = resolvedConfig.env[doc.envVar];
    if (!url) {
      console.warn(
        `[legal-pages] ${doc.envVar} is not set — skipping /${doc.slug}`,
      );
      return null;
    }

    if (!renderMarkdown) {
      // Imported lazily so a build that skips both docs pays nothing.
      const [
        { unified },
        remarkParse,
        remarkBreaks,
        remarkRehype,
        rehypeStringify,
      ] = await Promise.all([
        import("unified"),
        import("remark-parse"),
        import("remark-breaks"),
        import("remark-rehype"),
        import("rehype-stringify"),
      ]);
      // remark-breaks matches the in-app LegalModal, so single line breaks
      // (e.g. Purpose / Legal Basis) render the same on both.
      const processor = unified()
        .use(remarkParse.default)
        .use(remarkBreaks.default)
        .use(remarkRehype.default)
        .use(rehypeStringify.default);
      renderMarkdown = async (markdown) =>
        String(await processor.process(markdown));
    }

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return pageTemplate(doc.title, await renderMarkdown(await response.text()));
  }

  return {
    name: "legal-pages",
    configResolved(config) {
      resolvedConfig = config;
    },
    // Serve the pages on demand in `vite dev`, where there is no build step.
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? "").split("?")[0].replace(/\/$/, "");
        const doc = DOCS.find((entry) => pathname === `/${entry.slug}`);
        if (!doc) return next();

        try {
          const html = await buildPage(doc);
          if (!html) return next();
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(html);
        } catch (error) {
          console.warn(
            `[legal-pages] dev render failed for /${doc.slug}: ${error.message}`,
          );
          next();
        }
      });
    },
    async closeBundle() {
      const outDir = path.resolve(
        resolvedConfig.root,
        resolvedConfig.build.outDir,
      );

      for (const doc of DOCS) {
        try {
          const html = await buildPage(doc);
          if (!html) continue;
          // Directory-style output so the page is served at /privacy rather
          // than /privacy.html, without relying on host-specific rewrites.
          const pageDir = path.join(outDir, doc.slug);
          fs.mkdirSync(pageDir, { recursive: true });
          fs.writeFileSync(
            path.join(pageDir, "index.html"),
            html,
            "utf8",
          );
          console.log(`[legal-pages] wrote /${doc.slug}`);
        } catch (error) {
          // Don't fail the build on a transient fetch problem, but make it
          // loud — a missing policy page breaks ad-network review.
          console.warn(
            `[legal-pages] FAILED to build /${doc.slug}: ${error.message}`,
          );
        }
      }
    },
  };
}

/**
 * Bundles the campaigns named in VITE_CAMPAIGNS (comma-separated ids) into
 * the app as `virtual:campaigns`, so nothing is fetched at runtime.
 * VITE_CAMPAIGNS_BASE_URL is the folder holding one sub-folder per campaign
 * (<base>/<id>/campaign.json + themes file + logos): a local path or a URL.
 * Logos referenced by the themes are inlined as data URLs.
 */
function campaignsPlugin() {
  const VIRTUAL_ID = "virtual:campaigns";
  const RESOLVED_ID = `\0${VIRTUAL_ID}`;
  const MIME = { svg: "image/svg+xml", png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg" };

  let resolvedConfig;

  async function readFile(ctx, base, file) {
    if (/^https?:\/\//.test(base)) {
      const response = await fetch(`${base}/${file}`);
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${file}`);
      return Buffer.from(await response.arrayBuffer());
    }
    const fullPath = path.resolve(resolvedConfig.root, base, file);
    ctx.addWatchFile(fullPath);
    return fs.readFileSync(fullPath);
  }

  async function loadCampaign(ctx, base, id) {
    const manifest = JSON.parse(String(await readFile(ctx, base, `${id}/campaign.json`)));
    const themesFile =
      typeof manifest.themesFile === "string" ? manifest.themesFile : "themes.json";
    const rawThemes = JSON.parse(String(await readFile(ctx, base, `${id}/${themesFile}`)));
    const themes = rawThemes.themes ?? rawThemes;

    for (const theme of Object.values(themes)) {
      const logo = theme?.app?.logo;
      if (typeof logo !== "string" || !logo || /^(\/|data:|https?:)/.test(logo)) continue;
      const mime = MIME[logo.split(".").pop().toLowerCase()];
      if (!mime) throw new Error(`unsupported logo type: ${logo}`);
      const data = await readFile(ctx, base, `${id}/${logo}`);
      theme.app.logo = `data:${mime};base64,${data.toString("base64")}`;
    }
    return { id, manifest, themes };
  }

  return {
    name: "campaigns",
    configResolved(config) {
      resolvedConfig = config;
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    async load(id) {
      if (id !== RESOLVED_ID) return null;
      const env = resolvedConfig.env;
      const ids = String(env.VITE_CAMPAIGNS ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      const base = String(env.VITE_CAMPAIGNS_BASE_URL ?? "").trim().replace(/\/+$/, "");
      const campaigns = [];
      for (const campaignId of base ? ids : []) {
        if (!/^[\w-]+$/.test(campaignId)) {
          this.warn(`campaign id "${campaignId}" is not valid; skipped`);
          continue;
        }
        try {
          campaigns.push(await loadCampaign(this, base, campaignId));
        } catch (error) {
          this.warn(`campaign "${campaignId}" skipped: ${error.message}`);
        }
      }
      if (campaigns.length > 0) {
        console.log(`[campaigns] bundled ${campaigns.map((item) => item.id).join(", ")}`);
      }
      return `export default ${JSON.stringify(campaigns)};`;
    },
  };
}

/**
 * Bundles the feature hints file (VITE_FEATURE_HINTS_URL: a local path or a
 * URL) into the app as `virtual:feature-hints`, so the nav can mark new
 * features without a request at runtime. Unset or unreadable = no hints.
 */
function featureHintsPlugin() {
  const VIRTUAL_ID = "virtual:feature-hints";
  const RESOLVED_ID = `\0${VIRTUAL_ID}`;
  let resolvedConfig;

  return {
    name: "feature-hints",
    configResolved(config) {
      resolvedConfig = config;
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    async load(id) {
      if (id !== RESOLVED_ID) return null;
      const location = String(resolvedConfig.env.VITE_FEATURE_HINTS_URL ?? "").trim();
      let hints = [];
      if (location) {
        try {
          let text;
          if (/^https?:\/\//.test(location)) {
            const response = await fetch(location);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            text = await response.text();
          } else {
            const fullPath = path.resolve(resolvedConfig.root, location);
            this.addWatchFile(fullPath);
            text = fs.readFileSync(fullPath, "utf8");
          }
          const data = JSON.parse(text);
          hints = Array.isArray(data) ? data : (data.hints ?? []);
        } catch (error) {
          this.warn(`feature hints skipped: ${error.message}`);
        }
      }
      return `export default ${JSON.stringify(hints)};`;
    },
  };
}

/**
 * Dev only: when VITE_UPDATES_URL is a file on disk (e.g. a local meta
 * checkout), the dev server serves its folder, so News reads the file
 * directly and its images load next to it. URLs are left as they are.
 */
function localUpdatesPlugin() {
  const BASE = "/__local-updates/";
  let folder = null;

  return {
    name: "local-updates",
    apply: "serve",
    config(_config, { mode }) {
      const location = String(loadEnv(mode, process.cwd(), "VITE_").VITE_UPDATES_URL ?? "").trim();
      if (!location || /^https?:\/\//.test(location)) return null;
      const fullPath = path.resolve(location);
      if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return null;
      folder = path.dirname(fullPath);
      return {
        define: {
          "import.meta.env.VITE_UPDATES_URL": JSON.stringify(BASE + path.basename(fullPath)),
        },
      };
    },
    configureServer(server) {
      if (!folder) return;
      server.middlewares.use(BASE, (req, res, next) => {
        const file = path.join(folder, decodeURIComponent((req.url ?? "").split("?")[0]));
        if (!file.startsWith(folder + path.sep) || !fs.existsSync(file)) return next();
        const types = { ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };
        res.setHeader("Content-Type", types[path.extname(file)] ?? "application/octet-stream");
        res.setHeader("Cache-Control", "no-store");
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

export default defineConfig({
  plugins: [
    themePreviewsPlugin(),
    react(),
    adsensePlugin(),
    legalPagesPlugin(),
    campaignsPlugin(),
    featureHintsPlugin(),
    localUpdatesPlugin(),
  ],
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(appVersion),
  },
  build: {
    // maplibre-gl is distributed as a large prebundled module and remains a
    // single chunk even with manual chunking.
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          const packageName = getPackageName(id);

          if (packageName === "maplibre-gl") {
            return "vendor-maplibre-core";
          }

          if (
            packageName?.startsWith("@maplibre/") ||
            packageName?.startsWith("@mapbox/") ||
            MAPLIBRE_DEP_PACKAGES.has(packageName)
          ) {
            return "vendor-maplibre-deps";
          }

          if (packageName?.startsWith("react-icons")) {
            return "vendor-icons";
          }

          if (
            packageName === "react" ||
            packageName === "react-dom" ||
            packageName === "react-colorful"
          ) {
            return "vendor-react";
          }
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
