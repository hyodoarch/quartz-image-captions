type ImageCaptionAlignment = "left" | "center" | "right";
interface ImageCaptionsOptions {
    /**
     * Optional regular expression compatible with Obsidian Image Captions.
     * The first capturing group becomes the displayed caption.
     * An empty string disables regex filtering.
     */
    captionRegex: string;
    /** Support %, %.%, and \\% filename placeholders. */
    enableFilenamePlaceholders: boolean;
    /** Parse inline Markdown inside figcaption. */
    enableCaptionMarkdown: boolean;
    /** Convert <<Note>> / <<Note|Alias>> to internal Markdown links. */
    enableCaptionWikilinks: boolean;
}
interface ParsedImageCaption {
    caption: string;
    alignment?: ImageCaptionAlignment;
    width?: string;
    height?: string;
    imageAlt: string;
}

export type { ImageCaptionAlignment, ImageCaptionsOptions, ParsedImageCaption };
