// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import remarkWikiLinks from "./src/plugins/remarkWikiLinks.ts";
import rehypeImagePlaceholders from "./src/plugins/rehypeImagePlaceholders.ts";
import noGpsInImages from "./src/plugins/noGpsInImages.ts";
import noBrokenLinks from "./src/plugins/noBrokenLinks.ts";
import { unified } from "@astrojs/markdown-remark";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync("./package.json", "utf-8"));

// https://astro.build/config
export default defineConfig({
  site: "https://www.outerreach.life",
  i18n: {
    locales: ["en", "it"],
    defaultLocale: "en",
    routing: {
      prefixDefaultLocale: false,
    },
    // No `fallback`: every route is physically duplicated under pages/it/, so
    // locale fallback is redundant. Enabling it injected a synthetic `/it`
    // redirect that collided with the real pages/it/index.astro and emitted
    // empty routes for the (shared, unprefixed) /photos pages.
  },
  // Grenze (German for "border") for titles, Rosario for text. Both are latin subsets with every
  // Western European accent; src/assets/fonts/README.md says how they were cut.
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Grenze",
      cssVariable: "--font-title",
      fallbacks: ["Georgia", "serif"],
      options: {
        variants: [
          {
            weight: "600",
            style: "normal",
            src: ["./src/assets/fonts/grenze-latin-600-subset.woff2"],
          },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: "Rosario",
      cssVariable: "--font-text",
      fallbacks: ["ui-sans-serif", "system-ui", "sans-serif"],
      options: {
        variants: [
          {
            weight: "400",
            style: "normal",
            src: ["./src/assets/fonts/rosario-latin-400-subset.woff2"],
          },
          {
            weight: "400",
            style: "italic",
            src: ["./src/assets/fonts/rosario-latin-400-italic-subset.woff2"],
          },
          {
            weight: "700",
            style: "normal",
            src: ["./src/assets/fonts/rosario-latin-700-subset.woff2"],
          },
        ],
      },
    },
  ],
  integrations: [noGpsInImages(), mdx(), sitemap(), noBrokenLinks()],
  markdown: {
    processor: unified({
      gfm: true,
      remarkPlugins: [remarkWikiLinks],
      rehypePlugins: [rehypeImagePlaceholders],
    }),
  },
  vite: {
    define: {
      __APP_VERSION__: JSON.stringify(version),
    },
  },
});
