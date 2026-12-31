import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

/**
 * Fails the build when a page links to an internal address that wasn't built. Compares against a
 * list of the built paths instead of asking the disk, because macOS ignores letter case and the
 * live host doesn't.
 */
export default function noBrokenLinks(): AstroIntegration {
  let origin = "";

  return {
    name: "no-broken-links",
    hooks: {
      "astro:config:done": ({ config }) => {
        origin = new URL(config.site!).origin;
      },
      "astro:build:done": ({ dir }) => {
        const root = fileURLToPath(dir);
        const files = fs
          .readdirSync(root, { recursive: true, encoding: "utf8" })
          .map((name) => `/${name.split(path.sep).join("/")}`);
        const built = new Set(files);
        const broken = new Set<string>();

        // The CMS page is a vendored app, not part of the site
        const pages = files.filter((file) => file.endsWith(".html") && !file.startsWith("/admin/"));

        for (const page of pages) {
          const html = fs.readFileSync(path.join(root, page), "utf8");
          const base = new URL(page.replace(/index\.html$/, ""), origin);

          for (const [, href] of html.matchAll(/<(?:a|link)\b[^>]*?\shref="([^"]*)"/g)) {
            const target = URL.parse(href.replaceAll("&amp;", "&").replaceAll("&#38;", "&"), base);
            if (target?.origin !== origin) continue;
            const pathname = decodeURIComponent(target.pathname);
            const isFile = built.has(pathname) && pathname.includes(".");
            if (!isFile && !built.has(`${pathname.replace(/\/$/, "")}/index.html`)) {
              broken.add(`  - ${href} on ${base.pathname}`);
            }
          }
        }

        if (broken.size > 0) {
          throw new Error(
            [
              "These internal links lead to pages that don't exist:",
              ...broken,
              "A [[wiki-link]] needs the exact file name of a published note in the same language.",
            ].join("\n"),
          );
        }
      },
    },
  };
}
