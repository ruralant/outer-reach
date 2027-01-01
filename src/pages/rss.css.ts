import css from "../styles/rss.css?raw";
import title from "../assets/fonts/grenze-latin-600-subset.woff2?url";
import text from "../assets/fonts/rosario-latin-400-subset.woff2?url";

const face = (family: string, weight: string, url: string) =>
  `@font-face {\n  font-family: "${family}";\n  font-weight: ${weight};\n  font-display: swap;\n  src: url("${url}") format("woff2");\n}\n`;

/** The feeds' stylesheet. Built here because the font files' names carry a hash. */
export const GET = () =>
  new Response(
    // @namespace rules must come before @font-face
    css.replace(
      "/* fonts */",
      face("Grenze", "600", title) + face("Rosario", "400", text).trimEnd(),
    ),
    { headers: { "Content-Type": "text/css; charset=utf-8" } },
  );
