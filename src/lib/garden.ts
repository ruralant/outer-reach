import { getCollection } from "astro:content";
import type { CollectionEntry } from "astro:content";
import { slugFromNoteId } from "../i18n/utils";

export type GardenNote = CollectionEntry<"garden">;

export type NoteStatus = "seed" | "growing" | "evergreen" | "experimental";

/**
 * Get all published (non-draft) garden notes.
 */
async function getAllNotes(): Promise<GardenNote[]> {
  const notes = await getCollection("garden");
  return notes.filter((note) => !note.data.draft);
}

/**
 * Get all published notes for a specific locale.
 */
export async function getNotesForLocale(locale: string): Promise<GardenNote[]> {
  const notes = await getAllNotes();
  return notes.filter((note) => note.id.startsWith(`${locale}/`));
}

/**
 * Extract wiki-link slugs from raw markdown body.
 *
 * Matches:
 *   [[slug]]
 *   [[slug|Display Text]]
 *
 * Returns an array of unique slugs (lowercased, trimmed).
 */
function extractWikiLinks(body: string): string[] {
  const regex = /\[\[([^\]|]+?)(?:\|[^\]]+?)?\]\]/g;
  const slugs = new Set<string>();
  let match: RegExpExecArray | null;

  while ((match = regex.exec(body)) !== null) {
    slugs.add(match[1].trim());
  }

  return Array.from(slugs);
}

/** Oldest first: the order of a garden bed, where new notes come up at the far end */
export function byAge(a: GardenNote, b: GardenNote) {
  return a.data.created.valueOf() - b.data.created.valueOf();
}

/**
 * The notes to show around one note: first those a wiki-link joins it to, in either direction,
 * then those that share the most tags with it.
 */
export function getNeighbours(note: GardenNote, allNotes: GardenNote[], limit = 7): GardenNote[] {
  const slug = slugFromNoteId(note.id);
  const links = extractWikiLinks(note.body ?? "");
  const isLinked = (other: GardenNote) =>
    links.includes(slugFromNoteId(other.id)) || extractWikiLinks(other.body ?? "").includes(slug);

  return allNotes
    .filter((other) => other.id !== note.id)
    .map((other) => ({
      other,
      linked: Number(isLinked(other)),
      shared: other.data.tags.filter((tag) => note.data.tags.includes(tag)).length,
    }))
    .filter(({ linked, shared }) => linked || shared)
    .sort((a, b) => b.linked - a.linked || b.shared - a.shared || a.other.data.title.localeCompare(b.other.data.title))
    .slice(0, limit)
    .map(({ other }) => other)
    .sort(byAge);
}

/**
 * Build a graph of notes and their wiki-link edges.
 * Used by the /garden/graph.json endpoint.
 */
export function getNoteGraph(allNotes: GardenNote[]) {
  const slugSet = new Set(allNotes.map((n) => slugFromNoteId(n.id)));

  const nodes = allNotes.map((note) => ({
    id: slugFromNoteId(note.id),
    title: note.data.title,
    status: note.data.status,
    tags: note.data.tags,
  }));

  const edges: { source: string; target: string }[] = [];

  for (const note of allNotes) {
    const links = extractWikiLinks(note.body ?? "");
    const sourceSlug = slugFromNoteId(note.id);
    for (const target of links) {
      // Only include edges to notes that actually exist
      if (slugSet.has(target)) {
        edges.push({ source: sourceSlug, target });
      }
    }
  }

  return { nodes, edges };
}

/**
 * Collect all unique tags across published notes.
 */
export function getAllTags(notes: GardenNote[]): string[] {
  const tagSet = new Set<string>();
  for (const note of notes) {
    for (const tag of note.data.tags) {
      tagSet.add(tag);
    }
  }
  return Array.from(tagSet).sort();
}

/**
 * All valid note statuses in display order.
 */
export const ALL_STATUSES: NoteStatus[] = [
  "evergreen",
  "growing",
  "seed",
  "experimental",
];
