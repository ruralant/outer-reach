import css from "../styles/rss.css?raw";
import serif from "../assets/fonts/instrument-serif-latin-400-subset.woff2?url";
import sans from "../assets/fonts/geist-latin-400-600-subset.woff2?url";

const face = (family: string, weight: string, url: string) =>
  `@font-face {\n  font-family: "${family}";\n  font-weight: ${weight};\n  font-display: swap;\n  src: url("${url}") format("woff2");\n}\n`;

/** The feeds' stylesheet. Built here because the font files' names carry a hash. */
export const GET = () =>
  new Response(
    // @namespace rules must come before @font-face
    css.replace(
      "/* fonts */",
      face("Instrument Serif", "400", serif) + face("Geist", "400 600", sans).trimEnd(),
    ),
    { headers: { "Content-Type": "text/css; charset=utf-8" } },
  );
