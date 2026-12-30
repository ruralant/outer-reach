import type { APIRoute, GetStaticPaths } from "astro";
import { ATPROTO_ON, getPublication, PUBLICATION_LANGS } from "../../lib/atproto";

// A dynamic route only so that no file is written while AT Protocol is off
export const getStaticPaths = (() =>
  ATPROTO_ON ? [{ params: { file: "atproto.json" } }] : []) satisfies GetStaticPaths;

// The records scripts/publish-atproto.js writes to the account after a production deploy
export const GET: APIRoute = async ({ site }) =>
  Response.json({
    // Tells the script which deploy it is looking at
    commit: process.env.VERCEL_GIT_COMMIT_SHA,
    icon: "/icon-512.png",
    publications: await Promise.all(PUBLICATION_LANGS.map((lang) => getPublication(lang, site!))),
  });
