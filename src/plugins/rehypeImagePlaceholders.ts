import { SKIP, visit } from "unist-util-visit";
import type { Plugin } from "unified";
import type { Element, Root } from "hast";

/**
 * Rehype plugin that wraps every markdown image in `<span class="img-placeholder">`, which
 * draws a pulsing box behind the image while it loads (see `.img-placeholder` in
 * global.css). The `<img>` can't carry that layer itself: replaced elements have no
 * `::before`. A `<span>`, so it stays valid inside the paragraph markdown puts an image in.
 *
 * Astro runs its own `rehype-images` after user plugins, and it finds the `<img>` by walking
 * the tree, so wrapped images are still optimized. Raw HTML `<img>` tags are not wrapped:
 * they are still unparsed text at this stage.
 */
const rehypeImagePlaceholders: Plugin<[], Root> = () => {
  return (tree: Root) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "img" || !parent || index === undefined) return;

      const wrapper: Element = {
        type: "element",
        tagName: "span",
        properties: { className: ["img-placeholder"] },
        children: [node],
      };
      parent.children[index] = wrapper;
      return SKIP;
    });
  };
};

export default rehypeImagePlaceholders;
