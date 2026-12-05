import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { defineConfig } from "vite";

const here = fileURLToPath(new URL(".", import.meta.url));
const src = (p: string) => fileURLToPath(new URL(`../src/${p}`, import.meta.url));

export default defineConfig({
  root: here,
  base: "/mayacharts/",
  resolve: {
    alias: [
      { find: /^mayacharts\/element$/, replacement: src("element.ts") },
      { find: /^mayacharts\/hierarchy$/, replacement: src("hierarchy.ts") },
      { find: /^mayacharts\/flow$/, replacement: src("flow.ts") },
      { find: /^mayacharts\/geo$/, replacement: src("geo.ts") },
      { find: /^mayacharts\/radial$/, replacement: src("radial.ts") },
      { find: /^mayacharts\/stats$/, replacement: src("stats.ts") },
      { find: /^mayacharts\/weave$/, replacement: src("weave.ts") },
      { find: /^mayacharts\/units$/, replacement: src("units.ts") },
      { find: /^mayacharts\/orbit$/, replacement: src("orbit.ts") },
      { find: /^mayacharts\/constellation$/, replacement: src("constellation.ts") },
      { find: /^mayacharts\/themes$/, replacement: src("themes.ts") },
      { find: /^mayacharts$/, replacement: src("index.ts") },
    ],
  },
  plugins: [
    {
      // why.html quotes sizes as %gzip:element.js%, %raw:element.js% and %version%. They are read
      // from dist/ here, gzip level 9 like scripts/size.mjs, so the page cannot drift from
      // `npm run size`. A missing file fails the build: run `npm run build` first.
      name: "dist-sizes",
      transformIndexHtml: (html) =>
        html.replace(/%(gzip|raw):([\w.-]+)%|%version%/g, (m, kind?: string, file?: string) => {
          if (!kind)
            return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"))
              .version;
          const buf = readFileSync(new URL(`../dist/${file}`, import.meta.url));
          const n = kind === "gzip" ? gzipSync(buf, { level: 9 }).length : buf.length;
          return `<data value="${n}">${(n / 1024).toFixed(2)} KB</data>`;
        }),
    },
    {
      // package.json "sideEffects" lists dist side-effect files, so bare imports were tree-shaken
      // and the modules never registered.
      name: "keep-side-effects",
      enforce: "pre",
      // Vite's alias plugin has already rewritten the id to the absolute path by the time this runs.
      async resolveId(id, importer, opts) {
        const sideEffectPattern =
          /^mayacharts\/(element|hierarchy|flow|geo|radial|stats|weave|units|orbit|constellation)$/;
        const srcFiles = [
          src("element.ts"),
          src("hierarchy.ts"),
          src("flow.ts"),
          src("geo.ts"),
          src("radial.ts"),
          src("stats.ts"),
          src("weave.ts"),
          src("units.ts"),
          src("orbit.ts"),
          src("constellation.ts"),
        ];
        if (!sideEffectPattern.test(id) && !srcFiles.includes(id)) return null;
        const r = await this.resolve(id, importer, { ...opts, skipSelf: true });
        return r && { ...r, moduleSideEffects: true };
      },
    },
  ],
  build: {
    // Browsers with native light-dark(). Older targets make the minifier lower it to a
    // prefers-color-scheme polyfill, which ignores the theme toggle's color-scheme.
    cssTarget: ["chrome123", "edge123", "firefox120", "safari17.5"],
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: `${here}index.html`,
        errors: `${here}errors.html`,
        ssr: `${here}ssr.html`,
        gallery: `${here}gallery.html`,
        scale: `${here}scale.html`,
        builder: `${here}builder.html`,
        docs: `${here}docs.html`,
        why: `${here}why.html`,
      },
    },
  },
});
