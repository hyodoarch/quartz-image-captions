import type {
  ImageCaptionAlignment,
  ImageCaptionsOptions,
  ParsedImageCaption,
} from "./types";

const filenamePlaceholder = "%";
const filenameExtensionPlaceholder = "%.%";

function safeDecodeUri(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function stripQueryAndHash(value: string): string {
  return value.split(/[?#]/, 1)[0] ?? value;
}

function filenameFromSrc(src: string, includeExtension: boolean): string {
  const clean = safeDecodeUri(stripQueryAndHash(src)).replace(/\\/g, "/");
  const filename = clean.split("/").filter(Boolean).at(-1) ?? clean;

  if (includeExtension) return filename;

  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(0, dot) : filename;
}

function applyCaptionRegex(caption: string, pattern: string): string {
  if (!pattern) return caption;

  try {
    const match = caption.match(new RegExp(pattern));
    return match?.[1] ?? "";
  } catch {
    // Match Obsidian Image Captions behaviour: invalid regex is ignored.
    return caption;
  }
}

function detectAlignment(value: string): ImageCaptionAlignment | undefined {
  const matches = [...value.matchAll(/(?:^|\|)(left|center|right)(?=\||$)/g)];
  const last = matches.at(-1)?.[1];
  return last as ImageCaptionAlignment | undefined;
}

function extractTrailingSize(
  alt: string,
  currentWidth?: string,
  currentHeight?: string,
): { alt: string; width?: string; height?: string } {
  const hasUsefulWidth = currentWidth && currentWidth !== "auto";
  const hasUsefulHeight = currentHeight && currentHeight !== "auto";

  if (hasUsefulWidth || hasUsefulHeight) {
    return {
      alt,
      width: currentWidth,
      height: currentHeight,
    };
  }

  const match = alt.match(/^(.*?)(?:\|\s*(\d+)(?:x(\d+))?)\s*$/);
  if (!match) {
    return {
      alt,
      width: currentWidth,
      height: currentHeight,
    };
  }

  return {
    alt: match[1] ?? "",
    width: match[2],
    height: match[3],
  };
}

export function parseImageCaption(
  rawAlt: string,
  src: string,
  currentWidth: string | undefined,
  currentHeight: string | undefined,
  options: ImageCaptionsOptions,
): ParsedImageCaption {
  const sized = extractTrailingSize(rawAlt.trim(), currentWidth, currentHeight);
  const imageAlt = sized.alt.trim();
  const alignment = detectAlignment(imageAlt);

  let caption = applyCaptionRegex(imageAlt, options.captionRegex);

  if (options.enableFilenamePlaceholders) {
    if (caption === filenamePlaceholder) {
      caption = filenameFromSrc(src, false);
    } else if (caption === filenameExtensionPlaceholder) {
      caption = filenameFromSrc(src, true);
    } else if (caption === `\\${filenamePlaceholder}`) {
      caption = filenamePlaceholder;
    }
  }

  return {
    caption,
    alignment,
    width: sized.width,
    height: sized.height,
    imageAlt,
  };
}

function escapeMarkdownLabel(value: string): string {
  return value.replace(/([\\\[\]])/g, "\\$1");
}

function escapeMarkdownDestination(value: string): string {
  return value.replace(/([<>])/g, "\\$1");
}

/**
 * Obsidian Image Captions uses <<Note>> because nested [[wikilinks]] collide
 * with the surrounding image embed. Quartz can resolve the resulting Markdown
 * link later via CrawlLinks.
 */
export function captionWikilinksToMarkdown(value: string): string {
  return value.replace(/<<(.*?)>>/g, (_match, inner: string) => {
    const pipe = inner.indexOf("|");
    const target = (pipe >= 0 ? inner.slice(0, pipe) : inner).trim();
    const label = (pipe >= 0 ? inner.slice(pipe + 1) : inner).trim();

    if (!target) return _match;

    return `[${escapeMarkdownLabel(label || target)}](<${escapeMarkdownDestination(target)}>)`;
  });
}
