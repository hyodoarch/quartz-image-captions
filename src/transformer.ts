import type { Element, ElementContent, Root, RootContent, Text } from "hast";
import type { PluggableList, Plugin } from "unified";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import type { QuartzTransformerPlugin } from "@quartz-community/types";

import type { ImageCaptionsOptions } from "./types";
import { captionWikilinksToMarkdown, parseImageCaption } from "./caption";
import {
  decodeProtectedCaptionAlias,
  protectCaptionMarkdownAliases,
} from "./protect";
import styles from "./styles/image-captions.scss";

const defaultOptions: ImageCaptionsOptions = {
  captionRegex: "",
  enableFilenamePlaceholders: true,
  enableCaptionMarkdown: true,
  enableCaptionWikilinks: true,
};

function propertyString(value: unknown): string | undefined {
  if (typeof value === "string" || typeof value === "number") return String(value);
  return undefined;
}

function isWhitespaceText(node: RootContent): node is Text {
  return node.type === "text" && node.value.trim() === "";
}

function isImageParagraphSeparator(node: RootContent): boolean {
  if (isWhitespaceText(node)) return true;

  return node.type === "element" && node.tagName === "br";
}

function isImageElement(node: RootContent): node is Element {
  return node.type === "element" && node.tagName === "img";
}

function elementClasses(node: Element): string[] {
  const className: unknown = node.properties.className;
  return Array.isArray(className)
    ? className.map(String)
    : typeof className === "string"
      ? className.split(/\s+/)
      : [];
}

function isImageEmbed(node: Element): boolean {
  const classes = elementClasses(node);
  return (
    node.tagName === "span" && classes.includes("internal-embed") && classes.includes("image-embed")
  );
}

/** Only unwrap the specific, single-image Obsidian embed, not arbitrary spans. */
function embeddedImage(node: RootContent): Element | undefined {
  if (node.type !== "element") return undefined;
  if (node.tagName === "img") return node;
  if (!isImageEmbed(node)) return undefined;

  const meaningful = node.children.filter((child) => !isWhitespaceText(child));
  const image = meaningful[0];
  return meaningful.length === 1 && image && isImageElement(image) ? image : undefined;
}

function isElementContent(node: RootContent): node is ElementContent {
  return node.type !== "doctype";
}

function isEmojiImage(node: Element): boolean {
  return elementClasses(node).includes("emoji");
}

/**
 * Render a caption as Markdown and return content that is valid inside
 * <figcaption>. Obsidian Image Captions likewise renders caption Markdown.
 */
function captionMarkdownChildren(markdown: string): ElementContent[] {
  const processor = unified().use(remarkParse).use(remarkGfm).use(remarkRehype);
  const mdast = processor.parse(markdown);
  const hast = processor.runSync(mdast) as Root;

  if (
    hast.children.length === 1 &&
    hast.children[0]?.type === "element" &&
    hast.children[0].tagName === "p"
  ) {
    return hast.children[0].children;
  }

  // A HAST Root may contain a doctype, but an Element may not. Captions are
  // normally inline content, so exclude any root-only doctype node here.
  return hast.children.filter(isElementContent);
}

function makeFigure(container: Element, options: ImageCaptionsOptions): Element | undefined {
  const image = embeddedImage(container);
  if (!image || isEmojiImage(image)) return undefined;

  const src = propertyString(image.properties?.src) ?? "";

  const protectedAlt = propertyString(image.properties?.alt) ?? "";
  const rawAlt = decodeProtectedCaptionAlias(protectedAlt);

  // Modern OFM supplies the original path as alt for embeds without a caption
  // (including size-only aliases). It is not an explicit filename caption.
  if (container !== image && rawAlt === propertyString(container.properties.src)) {
    return undefined;
  }

  const currentWidth = propertyString(image.properties?.width ?? container.properties.width);
  const currentHeight = propertyString(image.properties?.height ?? container.properties.height);

  const parsed = parseImageCaption(rawAlt, src, currentWidth, currentHeight, options);

  // Keep the full Image Captions alias (e.g. "caption|right") on the image.
  // This matches the Obsidian plugin's CSS convention and also preserves useful alt text.
  // Prepare modern embeds on a copy: a rejected image-only group must retain
  // its ordinary OFM rendering.
  const captionedImage: Element = {
    ...image,
    properties: { ...image.properties, alt: parsed.imageAlt },
  };

  if (parsed.width && parsed.width !== "auto") captionedImage.properties.width = parsed.width;
  if (parsed.height && parsed.height !== "auto") captionedImage.properties.height = parsed.height;

  // Legacy bare images rely on this plugin to interpret Markdown size aliases,
  // even when there is no caption or the paragraph cannot become figures.
  if (container === image) image.properties = captionedImage.properties;

  if (!parsed.caption) return undefined;

  const captionSource = options.enableCaptionWikilinks
    ? captionWikilinksToMarkdown(parsed.caption)
    : parsed.caption;

  const captionChildren: ElementContent[] = options.enableCaptionMarkdown
    ? captionMarkdownChildren(captionSource)
    : [{ type: "text", value: captionSource }];

  const classes = ["image-captions-figure"];
  if (parsed.alignment) classes.push(`image-captions-${parsed.alignment}`);

  const figcaption: Element = {
    type: "element",
    tagName: "figcaption",
    properties: {
      className: ["image-captions-caption"],
    },
    children: captionChildren,
  };

  // Promote the embed rather than putting a block figure inside its inline
  // span. Preserve embed metadata and figure > img CSS compatibility.
  const figure: Element = {
    ...(container !== image ? container : {}),
    type: "element",
    tagName: "figure",
    properties: {
      ...(container !== image ? container.properties : {}),
      className: [
        ...new Set([...classes, ...(container !== image ? elementClasses(container) : [])]),
      ],
    },
    children:
      container === image
        ? [captionedImage, figcaption]
        : [
            ...container.children.map((child) => (child === image ? captionedImage : child)),
            figcaption,
          ],
  };

  if (container !== image) {
    figure.properties.alt = parsed.imageAlt;
    if (parsed.width && parsed.width !== "auto") figure.properties.width = parsed.width;
    if (parsed.height && parsed.height !== "auto") figure.properties.height = parsed.height;
  }

  return figure;
}

function transformTree(root: Root, options: ImageCaptionsOptions): void {
  // Restore aliases independently of caption eligibility, including inline
  // images and mixed paragraphs which must not acquire block-level figures.
  const restoreAliases = (parent: Root | Element): void => {
    for (const child of parent.children) {
      if (child.type !== "element") continue;
      if (isImageElement(child) || isImageEmbed(child)) {
        const alt = propertyString(child.properties.alt);
        if (alt !== undefined) {
          const decoded = decodeProtectedCaptionAlias(alt);
          if (decoded !== alt) child.properties.alt = decoded;
        }
      }
      restoreAliases(child);
    }
  };
  restoreAliases(root);

  // Only these flow-content parents can receive a figure. In particular,
  // never generate one inside a paragraph, link, span, heading or caption.
  const flowParents = new Set([
    "div",
    "section",
    "article",
    "main",
    "aside",
    "nav",
    "header",
    "footer",
    "blockquote",
    "li",
    "dd",
    "td",
    "th",
    "details",
    "dialog",
  ]);
  const walk = (parent: Root | Element, insideFigure = false): void => {
    const allowsFigure =
      !insideFigure && (parent.type === "root" || flowParents.has(parent.tagName));
    for (let index = 0; index < parent.children.length; index += 1) {
      const child = parent.children[index];
      if (child?.type !== "element") continue;

      // Markdown produces a paragraph containing images or image embeds.
      // Replacing the whole paragraph avoids invalid <p><figure> nesting.
      if (child.tagName === "p" && allowsFigure) {
        const meaningful = child.children.filter((node) => !isImageParagraphSeparator(node));

        const images = meaningful.filter(
          (node): node is Element => node.type === "element" && embeddedImage(node) !== undefined,
        );
        if (meaningful.length > 0 && images.length === meaningful.length) {
          const figures = images.map((node) => makeFigure(node, options));

          // Retain the legacy all-or-nothing behavior for mixed captioned and
          // captionless groups.
          if (
            figures.length > 0 &&
            figures.every((figure): figure is Element => figure !== undefined)
          ) {
            parent.children.splice(index, 1, ...figures);

            index += figures.length - 1;

            continue;
          }
        }
      }

      // Root-level or already block-level images can also be wrapped safely.
      if (allowsFigure && embeddedImage(child)) {
        const figure = makeFigure(child, options);
        if (figure) {
          parent.children[index] = figure;
          continue;
        }
      }

      walk(child, insideFigure || child.tagName === "figure");
    }
  };

  walk(root);
}

const rehypeImageCaptions = (options: ImageCaptionsOptions): Plugin<[], Root> => {
  return () => (tree: Root) => {
    transformTree(tree, options);
  };
};

/**
 * Quartz v5 transformer compatible with Obsidian Image Captions notation.
 *
 * Recommended order: 45, after GitHubFlavoredMarkdown (30) and
 * ObsidianFlavoredMarkdown (40), before built-in links (60).
 * ObsidianFlavoredMarkdown first turns ![[...]] embeds into
 * image nodes; this plugin then wraps captioned images in figure/figcaption.
 */
export const ImageCaptions: QuartzTransformerPlugin<Partial<ImageCaptionsOptions>> = (
  userOptions?: Partial<ImageCaptionsOptions>,
) => {
  const options = { ...defaultOptions, ...userOptions };

  return {
    name: "ImageCaptions",

    textTransform(_ctx, src) {
      return protectCaptionMarkdownAliases(src);
    },

    htmlPlugins(): PluggableList {
      return [rehypeImageCaptions(options)];
    },

    externalResources() {
      return {
        css: [
          {
            content: styles,
            inline: true,
          },
        ],
        js: [],
        additionalHead: [],
      };
    },
  };
};
