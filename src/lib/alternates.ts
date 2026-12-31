import { getNotesForLocale, getAllTags } from "./garden";
import { getPostsForLocale, getAllBlogTags } from "./blog";
import { localePath, slugFromNoteId } from "../i18n/utils";
import { defaultLang, type Lang } from "../i18n/ui";

export interface Alternate {
  lang: Lang;
  path: string;
  /** False when the page has no twin in the other language and `path` leads to the nearest list instead */
  exact: boolean;
}

/**
 * Where the current page lives in the other language. Routes are mirrored, but notes, posts and
 * tags exist per language (tags are translated), so those are looked up.
 */
export async function getAlternate(url: URL, currentLang: Lang): Promise<Alternate> {
  const lang: Lang = currentLang === "en" ? "it" : "en";
  const pathname = decodeURIComponent(url.pathname);
  const path =
    currentLang === defaultLang ? pathname : pathname.replace(new RegExp(`^/${currentLang}(?=/|$)`), "") || "/";

  // One file, /404.html, serves both languages
  if (/^\/404\/?$/.test(path)) return { lang, path: localePath(lang, "/"), exact: false };

  const [, collection, tags, name] = path.match(/^\/(blog|garden)\/(tags\/)?([^/]+)\/?$/) ?? [];
  if (!collection || name === "tags") return { lang, path: localePath(lang, path), exact: true };

  const entries = collection === "blog" ? await getPostsForLocale(lang) : await getNotesForLocale(lang);
  const names = tags
    ? collection === "blog"
      ? getAllBlogTags(await getPostsForLocale(lang))
      : getAllTags(await getNotesForLocale(lang))
    : entries.map((entry) => slugFromNoteId(entry.id));

  const exact = names.includes(name);
  return { lang, path: localePath(lang, exact ? path : `/${collection}/${tags ?? ""}`), exact };
}
