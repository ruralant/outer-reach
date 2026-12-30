import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";

/** @typedef {{ uri: string, value: Record<string, unknown> }} AtRecord */
/** @typedef {AtRecord & { documents: (AtRecord & { blueskyPost?: string })[] }} Publication */
/** @typedef {{ commit?: string, icon: string, publications: Publication[] }} Manifest */

const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";

/** @param {string} uri */
const parseUri = (uri) => {
  const [repo, collection, rkey] = uri.slice("at://".length).split("/");
  return { repo, collection, rkey };
};

/**
 * The CID an account's server gives a blob, worked out here so an unchanged icon isn't uploaded again
 * @param {Buffer} bytes
 */
const blobCid = (bytes) => {
  const digest = createHash("sha256").update(bytes).digest();
  const bits = [0x01, 0x55, 0x12, 0x20, ...digest]
    .map((byte) => byte.toString(2).padStart(8, "0"))
    .join("");
  const groups = bits.match(/.{1,5}/g) ?? [];
  return `b${groups.map((group) => BASE32[parseInt(group.padEnd(5, "0"), 2)]).join("")}`;
};

/**
 * Waits until the site serves the build of a commit, because readers check a record against the
 * page it points to.
 *
 * @param {string} site
 * @param {string} commit
 * @param {{ request?: typeof fetch, attempts?: number, delay?: number }} [options]
 * @returns {Promise<Manifest>}
 */
export async function waitForDeploy(site, commit, options = {}) {
  const { request = fetch, attempts = 60, delay = 10_000 } = options;
  let last = "";
  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (attempt > 1) await sleep(delay);
    const response = await request(`${site}/api/atproto.json`).catch(() => undefined);
    if (response?.ok) {
      /** @type {Manifest} */
      const manifest = await response.json();
      if (manifest.commit === commit) return manifest;
      last = `it serves ${manifest.commit ?? "a build that doesn't name its commit"}`;
    } else {
      last = `api/atproto.json answered ${response?.status ?? "nothing"}`;
    }
  }
  throw new Error(`${site} never served ${commit}: ${last}`);
}

/**
 * Makes the account's standard.site records match the manifest: writes new and changed ones, and
 * deletes those of pages no longer published. Records of any other publication on the same account
 * are left alone.
 *
 * @param {string} site
 * @param {Manifest} manifest
 * @param {string} password An app password, never the account's own
 * @param {typeof fetch} [request]
 * @returns {Promise<string>} What changed, for the log
 */
export async function publish(site, { icon, publications }, password, request = fetch) {
  for (const { uri, documents } of publications) {
    if (documents.length === 0) throw new Error(`${uri} has no pages, so nothing was changed`);
  }

  /** @param {string} url @param {RequestInit} [init] */
  const send = async (url, init) => {
    const response = await request(url, init);
    if (response.ok) return response;
    throw new Error(
      `${new URL(url).pathname} answered ${response.status}: ${await response.text()}`
    );
  };
  /** @param {string} url @param {RequestInit} [init] */
  const json = async (url, init) => (await send(url, init)).json();

  const didDocument = await json(`${site}/.well-known/did.json`);
  /** @type {string} */
  const did = didDocument.id;
  /** @type {string | undefined} */
  const server = didDocument.service?.find((/** @type {{ id: string }} */ { id }) =>
    id.endsWith("#atproto_pds")
  )?.serviceEndpoint;
  if (!server) throw new Error(`${did} has no data server`);

  /** @param {string} method @param {Record<string, string>} params */
  const query = (method, params) => json(`${server}/xrpc/${method}?${new URLSearchParams(params)}`);

  /** @param {string} method @param {unknown} body @param {string} [token] */
  const call = (method, body, token) =>
    json(`${server}/xrpc/${method}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` })
      },
      body: JSON.stringify(body)
    });

  /** @param {string} collection @returns {Promise<Map<string, Record<string, unknown>>>} */
  const list = async (collection) => {
    const records = new Map();
    let cursor = "";
    do {
      const page = await query("com.atproto.repo.listRecords", {
        repo: did,
        collection,
        limit: "100",
        ...(cursor && { cursor })
      });
      for (const { uri, value } of page.records) records.set(uri, value);
      cursor = page.cursor ?? "";
    } while (cursor);
    return records;
  };

  const session = await call("com.atproto.server.createSession", { identifier: did, password });
  /** @param {string} method @param {unknown} body */
  const write = (method, body) => call(method, body, session.accessJwt);

  const livePublications = await list("site.standard.publication");
  const liveDocuments = await list("site.standard.document");

  // Every lookup that can fail comes before the first write
  const documents = await Promise.all(
    publications
      .flatMap((publication) => publication.documents)
      .map(async ({ uri, blueskyPost, value }) => {
        if (!blueskyPost) return { uri, value };
        const { cid } = await query("com.atproto.repo.getRecord", parseUri(blueskyPost));
        return { uri, value: { ...value, bskyPostRef: { uri: blueskyPost, cid } } };
      })
  );

  const iconBytes = Buffer.from(await (await send(`${site}${icon}`)).arrayBuffer());
  const iconCid = blobCid(iconBytes);
  const liveIcon = [...livePublications.values()]
    .map((value) => /** @type {{ ref?: { $link?: string } } | undefined} */ (value.icon))
    .find((blob) => blob?.ref?.$link === iconCid);
  const iconBlob =
    liveIcon ??
    (
      await json(`${server}/xrpc/com.atproto.repo.uploadBlob`, {
        method: "POST",
        headers: { "Content-Type": "image/png", Authorization: `Bearer ${session.accessJwt}` },
        body: iconBytes
      })
    ).blob;

  // Publications first: a document points to its own
  const wanted = [
    ...publications.map(({ uri, value }) => ({ uri, value: { ...value, icon: iconBlob } })),
    ...documents
  ];
  const live = new Map([...livePublications, ...liveDocuments]);
  const changed = wanted.filter(({ uri, value }) => !isDeepStrictEqual(live.get(uri), value));
  for (const { uri, value } of changed) {
    await write("com.atproto.repo.putRecord", { ...parseUri(uri), record: value });
  }

  const sites = new Set(publications.map(({ uri }) => uri));
  const wantedUris = new Set(documents.map(({ uri }) => uri));
  const removed = [...liveDocuments].filter(
    ([uri, value]) => sites.has(/** @type {string} */ (value.site)) && !wantedUris.has(uri)
  );
  for (const [uri] of removed) await write("com.atproto.repo.deleteRecord", parseUri(uri));

  return `AT Protocol: ${changed.length} records written, ${removed.length} removed, ${documents.length} pages published`;
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const { SITE_URL, GITHUB_SHA, ATPROTO_APP_PASSWORD } = process.env;
  if (!ATPROTO_APP_PASSWORD) {
    console.log("AT Protocol: ATPROTO_APP_PASSWORD isn't set, skipping");
  } else if (!SITE_URL || !GITHUB_SHA) {
    throw new Error("SITE_URL and GITHUB_SHA are needed");
  } else {
    const manifest = await waitForDeploy(SITE_URL, GITHUB_SHA);
    console.log(await publish(SITE_URL, manifest, ATPROTO_APP_PASSWORD));
  }
}
