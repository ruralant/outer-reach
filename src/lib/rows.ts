import type { BlogPost } from "./blog";
import type { GardenNote } from "./garden";
import { daylightHours } from "./daylight";
import { localePath, gardenNotePath, slugFromNoteId, localeDateString, useTranslations } from "../i18n/utils";

/** "14 May 2026, 16 hours of daylight" */
export function postMeta(published: Date, lang: string) {
  const daylight = String(useTranslations(lang)("blog.daylight"));
  return `${localeDateString(published, lang)}, ${daylight.replace("{hours}", String(Math.round(daylightHours(published))))}`;
}

/** "Growing, planted 12 June 2025" */
export function noteMeta({ status, created }: GardenNote["data"], lang: string) {
  const t = useTranslations(lang);
  return `${t(`status.${status}`)}, ${String(t("note.plantedOn")).replace("{date}", localeDateString(created, lang))}`;
}

/** Props for a `ListRow` showing a blog post. */
export function postRow(post: BlogPost, lang: string) {
  return {
    href: localePath(lang, `/blog/${slugFromNoteId(post.id)}`),
    title: post.data.title,
    description: post.data.description,
    meta: postMeta(post.data.published, lang),
    date: post.data.published,
    tags: post.data.tags.map((tag) => ({ label: tag, href: localePath(lang, `/blog/tags/${tag}`) })),
  };
}

/** Props for a `ListRow` showing a garden note. */
export function noteRow(note: GardenNote, lang: string) {
  return {
    href: gardenNotePath(lang, slugFromNoteId(note.id)),
    title: note.data.title,
    description: note.data.description,
    meta: noteMeta(note.data, lang),
    note,
    tags: note.data.tags.map((tag) => ({ label: tag, href: localePath(lang, `/garden/tags/${tag}`) })),
  };
}
