const protectedCaptionPrefix = "__QIC_CAPTION_";
const protectedCaptionSuffix = "_END__";

export function encodeProtectedCaptionAlias(value: string): string {
  const encoded = Buffer.from(value, "utf8").toString("base64url");
  return `${protectedCaptionPrefix}${encoded}${protectedCaptionSuffix}`;
}

export function decodeProtectedCaptionAlias(value: string): string {
  if (
    !value.startsWith(protectedCaptionPrefix) ||
    !value.endsWith(protectedCaptionSuffix)
  ) {
    return value;
  }

  const encoded = value.slice(
    protectedCaptionPrefix.length,
    -protectedCaptionSuffix.length,
  );

  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) {
    return value;
  }

  try {
    return Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return value;
  }
}

/**
 * Protect Obsidian image-caption aliases containing Markdown links.
 *
 * Example:
 * ![[image.jpg|Caption [Link](https://example.com)|right|350]]
 *
 * remark-obsidian cannot parse [ and ] inside a wikilink alias, so the
 * complete alias is temporarily encoded before Markdown parsing.
 */
export function protectCaptionMarkdownAliases(src: string): string {
  let result = "";
  let cursor = 0;

  while (cursor < src.length) {
    const start = src.indexOf("![[", cursor);

    if (start < 0) {
      result += src.slice(cursor);
      break;
    }

    result += src.slice(cursor, start);

    const end = src.indexOf("]]", start + 3);

    if (end < 0) {
      result += src.slice(start);
      break;
    }

    const body = src.slice(start + 3, end);
    const pipeIndex = body.indexOf("|");

    if (pipeIndex < 0) {
      result += src.slice(start, end + 2);
      cursor = end + 2;
      continue;
    }

    const target = body.slice(0, pipeIndex);
    const alias = body.slice(pipeIndex + 1);

    // Markdown links contain [ and ], which collide with Obsidian wikilinks.
    if (alias.includes("[") || alias.includes("]")) {
      const protectedAlias = encodeProtectedCaptionAlias(alias);
      result += `![[${target}|${protectedAlias}]]`;
    } else {
      result += src.slice(start, end + 2);
    }

    cursor = end + 2;
  }

  return result;
}