import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getNotesForLocale } from "./garden";
import { getSortedPostsForLocale } from "./blog";
import { useTranslations, localePath, localeDateString, slugFromNoteId } from "../i18n/utils";
import type { Lang } from "../i18n/ui";

const languageCodes: Record<Lang, string> = { en: "en-gb", it: "it" };

/**
 * One language's feed. `rss.css` styles it for anyone who opens it in a browser. CSS can't add
 * links or write a date out in words, so the feed carries a few XHTML elements (`h:`), which feed
 * readers skip.
 */
export async function buildFeed(lang: Lang, context: APIContext) {
  const t = useTranslations(lang);

  const notes = (await getNotesForLocale(lang)).map(({ id, data }) => ({
    title: data.title,
    pubDate: data.created,
    description: data.description,
    link: localePath(lang, `/garden/${slugFromNoteId(id)}/`),
    author: data.author,
    readMore: t("rss.readNote"),
  }));
  const posts = (await getSortedPostsForLocale(lang)).map(({ id, data }) => ({
    title: data.title,
    pubDate: data.published,
    description: data.description,
    link: localePath(lang, `/blog/${slugFromNoteId(id)}/`),
    author: data.author,
    readMore: t("rss.readPost"),
  }));

  const feed = await rss({
    title: t("rss.title") as string,
    description: t("rss.description") as string,
    site: context.site!,
    stylesheet: "/rss.css",
    xmlns: { h: "http://www.w3.org/1999/xhtml" },
    items: [...notes, ...posts]
      .sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf())
      .map(({ readMore, ...item }) => ({
        ...item,
        customData:
          `<h:time>${localeDateString(item.pubDate, lang)}</h:time>` +
          `<h:a href="${new URL(item.link, context.site).href}">${readMore}</h:a>`,
      })),
    // The text and the link are separate elements: the RSS package loses the order of mixed content
    customData: `<language>${languageCodes[lang]}</language><h:p><h:span>${t("rss.intro")}</h:span><h:a href="https://aboutfeeds.com/">${t("rss.what")}</h:a></h:p>`,
  });

  // The RSS package leaves out the type, which the xml-stylesheet spec requires
  const xml = (await feed.text()).replace('href="/rss.css"?>', 'href="/rss.css" type="text/css"?>');
  return new Response(xml, { headers: feed.headers });
}
