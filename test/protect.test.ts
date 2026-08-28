import { describe, expect, it } from "vitest";
import {
  decodeProtectedCaptionAlias,
  protectCaptionMarkdownAliases,
} from "../src/protect";

describe("caption Markdown link protection", () => {
  it("protects a Markdown link inside an Obsidian image caption", () => {
    const source =
      "![[image.jpg|Caption [Wikipedia](https://example.com)|right|350]]";

    const result = protectCaptionMarkdownAliases(source);

    expect(result).not.toContain("[Wikipedia](https://example.com)");
    expect(result).toContain("__QIC_CAPTION_");
  });

  it("leaves a normal caption unchanged", () => {
    const source = "![[image.jpg|Normal caption|right|350]]";

    expect(protectCaptionMarkdownAliases(source)).toBe(source);
  });

  it("restores the complete caption alias", () => {
    const source =
      "![[image.jpg|Caption [Wikipedia](https://example.com)|right|350]]";

    const protectedSource = protectCaptionMarkdownAliases(source);

    const match = protectedSource.match(
      /!\[\[image\.jpg\|(.+)\]\]/,
    );

    expect(match?.[1]).toBeDefined();

    const restored = decodeProtectedCaptionAlias(match![1]);

    expect(restored).toBe(
      "Caption [Wikipedia](https://example.com)|right|350",
    );
  });
});