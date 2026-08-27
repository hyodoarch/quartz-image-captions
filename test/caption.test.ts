import { describe, expect, it } from "vitest";
import { captionWikilinksToMarkdown, parseImageCaption } from "../src/caption";
import type { ImageCaptionsOptions } from "../src/types";

const baseOptions: ImageCaptionsOptions = {
  captionRegex: "",
  enableFilenamePlaceholders: true,
  enableCaptionMarkdown: true,
  enableCaptionWikilinks: true,
};

describe("parseImageCaption", () => {
  it("keeps a basic caption", () => {
    const result = parseImageCaption("ランドリー室。", "image.jpg", undefined, undefined, baseOptions);
    expect(result.caption).toBe("ランドリー室。");
  });

  it("detects right alignment", () => {
    const result = parseImageCaption("caption|right", "image.jpg", undefined, undefined, baseOptions);
    expect(result.alignment).toBe("right");
  });

  it("uses Obsidian-compatible caption regex filtering", () => {
    const result = parseImageCaption(
      "caption|right",
      "image.jpg",
      undefined,
      undefined,
      { ...baseOptions, captionRegex: "^([^|]+)" },
    );
    expect(result.caption).toBe("caption");
  });

  it("extracts a trailing width used by standard Markdown images", () => {
    const result = parseImageCaption(
      "caption|right|405",
      "image.jpg",
      undefined,
      undefined,
      baseOptions,
    );
    expect(result.width).toBe("405");
    expect(result.imageAlt).toBe("caption|right");
    expect(result.alignment).toBe("right");
  });

  it("uses filename without extension for %", () => {
    const result = parseImageCaption("%", "assets/my-photo.jpg", undefined, undefined, baseOptions);
    expect(result.caption).toBe("my-photo");
  });

  it("uses filename with extension for %.%", () => {
    const result = parseImageCaption("%.%", "assets/my-photo.jpg", undefined, undefined, baseOptions);
    expect(result.caption).toBe("my-photo.jpg");
  });

  it("renders escaped percent literally", () => {
    const result = parseImageCaption("\\%", "assets/my-photo.jpg", undefined, undefined, baseOptions);
    expect(result.caption).toBe("%");
  });
});

describe("captionWikilinksToMarkdown", () => {
  it("converts <<Note>>", () => {
    expect(captionWikilinksToMarkdown("See <<My Note>>")).toBe("See [My Note](<My Note>)");
  });

  it("converts <<Note|Alias>>", () => {
    expect(captionWikilinksToMarkdown("See <<My Note|the note>>")).toBe(
      "See [the note](<My Note>)",
    );
  });
});
