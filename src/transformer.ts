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

function isElementContent(node: RootContent): node is ElementContent {
  return node.type !== "doctype";
}

function isEmojiImage(node: Element): boolean {
  const className = node.properties?.className;
  const classes = Array.isArray(className)
    ? className.map(String)
    : className == null
      ? []
      : [String(className)];

  return classes.includes("emoji");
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

function makeFigure(image: Element, options: ImageCaptionsOptions): Element | undefined {
  if (isEmojiImage(image)) return undefined;

  const src = propertyString(image.properties?.src) ?? "";

  const protectedAlt = propertyString(image.properties?.alt) ?? "";
  const rawAlt = decodeProtectedCaptionAlias(protectedAlt);

  const currentWidth = propertyString(image.properties?.width);
  const currentHeight = propertyString(image.properties?.height);

  const parsed = parseImageCaption(rawAlt, src, currentWidth, currentHeight, options);

  // Keep the full Image Captions alias (e.g. "caption|right") on the image.
  // This matches the Obsidian plugin's CSS convention and also preserves useful alt text.
  image.properties = {
    ...image.properties,
    alt: parsed.imageAlt,
  };

  if (parsed.width && parsed.width !== "auto") image.properties.width = parsed.width;
  if (parsed.height && parsed.height !== "auto") image.properties.height = parsed.height;

  // No caption means: leave Quartz's ordinary image rendering untouched.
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

  return {
    type: "element",
    tagName: "figure",
    properties: {
      className: classes,
    },
    children: [image, figcaption],
  };
}

function transformTree(root: Root, options: ImageCaptionsOptions): void {
  const walk = (parent: Root | Element, insideParagraph = false): void => {
    for (let index = 0; index < parent.children.length; index += 1) {
      const child = parent.children[index];
      if (child?.type !== "element") continue;

      // Preferred case: Markdown produces <p><img></p> for a standalone image.
      // Replacing the whole paragraph avoids invalid <p><figure> nesting.
      if (child.tagName === "p") {
        const meaningful = child.children.filter(
          (node) => !isImageParagraphSeparator(node),
        );

        const images = meaningful.filter(isImageElement);

        // p の内容が画像だけなら、
        // 1枚でも複数枚でもそれぞれ figure に変換する
        if (meaningful.length > 0 && images.length === meaningful.length) {
          const figures = images.map((image) => makeFigure(image, options));

          // すべてキャプション付き画像だった場合だけ変換する。
          // captionなし画像を含む場合は従来の p をそのまま残す。
          if (
            figures.length > 0 &&
            figures.every((figure): figure is Element => figure !== undefined)
          ) {
            parent.children.splice(index, 1, ...figures);

            // 追加した figure 分だけ index を進める
            index += figures.length - 1;

            continue;
          }
        }
      }

      // Root-level or already block-level images can also be wrapped safely.
      if (child.tagName === "img" && !insideParagraph) {
        const figure = makeFigure(child, options);
        if (figure) {
          parent.children[index] = figure;
          continue;
        }
      }

      walk(child, insideParagraph || child.tagName === "p");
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
 * Recommended order: 35, after ObsidianFlavoredMarkdown (30) and before
 * CrawlLinks (60). ObsidianFlavoredMarkdown first turns ![[...]] embeds into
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
