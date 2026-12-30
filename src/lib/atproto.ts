import { getNotesForLocale, type GardenNote } from "./garden";
import { getPostsForLocale, type BlogPost } from "./blog";
import { slugFromNoteId, useTranslations } from "../i18n/utils";
import { languages, type Lang } from "../i18n/ui";

/**
 * The site's AT Protocol account. Permanent: another host name here means another account. It is
 * the www host because the bare domain redirects, which did:web resolvers reject.
 */
export const ATPROTO_DID = "did:web:www.outerreach.life";
export const ATPROTO_HANDLE = "outerreach.life";

/** Public key and address of the account's server. Both are set, or the site has no trace of AT Protocol. */
export const ATPROTO_SIGNING_KEY: string | undefined = import.meta.env.PUBLIC_ATPROTO_SIGNING_KEY;
export const ATPROTO_HOST: string | undefined = import.meta.env.PUBLIC_ATPROTO_HOST;
export const ATPROTO_ON = Boolean(ATPROTO_SIGNING_KEY && ATPROTO_HOST);

/**
 * One publication per language, because the records have no language field. Any fixed TID works as
 * a key, but changing one makes a new publication and orphans the old one.
 */
export const PUBLICATION_URIS: Record<Lang, string> = {
  en: `at://${ATPROTO_DID}/site.standard.publication/3n5tufces2222`,
  it: `at://${ATPROTO_DID}/site.standard.publication/3n5tufces2223`,
};

type Entry = BlogPost | GardenNote;

const BASE32 = "234567abcdefghijklmnopqrstuvwxyz";

const entryDate = (entry: Entry): Date =>
  entry.collection === "blog" ? entry.data.published : entry.data.created;

/**
 * standard.site records are keyed by TID, a timestamp in base32. Deriving it from the entry's date
 * and file lets a page name its record without storing the key; changing either makes a new record.
 */
const recordKey = (entry: Entry): string => {
  // Includes the locale: a translation shares its original's slug and date
  const name = `${entry.collection}/${entry.id}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    hash = Math.imul(hash ^ name.charCodeAt(i), 0x01000193) >>> 0;
  }
  // The hash stands in for the microseconds, so entries from the same day get different keys
  let id = (BigInt(entryDate(entry).getTime()) * 1000n + BigInt(hash)) << 10n;
  let key = "";
  for (let i = 0; i < 13; i++) {
    key = BASE32[Number(id & 31n)] + key;
    id >>= 5n;
  }
  return key;
};

export const documentUri = (entry: Entry): string =>
  `at://${ATPROTO_DID}/site.standard.document/${recordKey(entry)}`;

/** Turns a `blueskyPost` web address into its AT URI. The Bluesky post must be the site's own. */
export const blueskyPostUri = (url: string): string =>
  `at://${ATPROTO_DID}/app.bsky.feed.post/${url.split("/").pop()}`;

/** The records of one language, as scripts/publish-atproto.js writes them to the account */
export const getPublication = async (lang: Lang, site: URL) => {
  const t = useTranslations(lang);
  const entries: Entry[] = [...(await getPostsForLocale(lang)), ...(await getNotesForLocale(lang))];
  const uri = PUBLICATION_URIS[lang];

  return {
    uri,
    value: {
      $type: "site.standard.publication",
      // No trailing slash: readers join it to each document's path
      url: new URL(lang === "en" ? "/" : `/${lang}`, site).href.replace(/\/$/, ""),
      name: t("atproto.name"),
      description: t("atproto.description"),
      preferences: { showInDiscover: true },
    },
    documents: entries.map((entry) => ({
      uri: documentUri(entry),
      blueskyPost: entry.data.blueskyPost && blueskyPostUri(entry.data.blueskyPost),
      value: {
        $type: "site.standard.document",
        site: uri,
        path: `/${entry.collection}/${slugFromNoteId(entry.id)}`,
        title: entry.data.title,
        description: entry.data.description,
        tags: entry.data.tags,
        publishedAt: entryDate(entry).toISOString(),
        updatedAt: entry.data.updated?.toISOString(),
      },
    })),
  };
};

export const PUBLICATION_LANGS = Object.keys(languages) as Lang[];
