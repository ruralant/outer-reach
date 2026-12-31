import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import { PLANTS } from "./lib/plants";

/** Web address of the site's own Bluesky post about an entry, whose replies are shown under it */
const blueskyPost = z
  .string()
  .regex(/^https:\/\/bsky\.app\/profile\/[^/]+\/post\/[a-z2-7]{13}$/, "Not a Bluesky post address")
  .optional();

const garden = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/garden" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    tags: z.array(z.string()).default([]),
    status: z
      .enum(["seed", "growing", "evergreen", "experimental"])
      .default("seed"),
    /** What the note is drawn as in the garden. Without one, its file name picks */
    plant: z.enum(PLANTS).optional(),
    created: z.coerce.date(),
    updated: z.coerce.date().optional(),
    author: z.string().optional(),
    draft: z.boolean().optional().default(false),
    blueskyPost,
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    tags: z.array(z.string()).default([]),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    author: z.string().optional(),
    draft: z.boolean().optional().default(false),
    blueskyPost,
  }),
});

export const collections = { garden, blog };
