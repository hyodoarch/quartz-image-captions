# Changelog

## Unreleased

- Fix captions for modern Obsidian image-embed wrappers while preserving legacy images, embed metadata, sizing, and existing CSS selectors.
- Restore protected caption aliases even when images remain inline.
- Change the default order to 45, after GitHub Flavored Markdown (30) and Obsidian Flavored Markdown (40).

## 0.2.0

- Added support for multiple captioned images in the same paragraph.
- Consecutive images without blank lines can now each be converted to `<figure>`.
- This allows multiple `left` or `right` images to sit side by side.
- Added support for Markdown links inside Obsidian-style image captions.
- Image-to-text wrapping behavior remains controlled by site CSS.


## 0.1.0

- Initial Quartz v5 transformer scaffold.
- Obsidian Image Captions-compatible caption notation.
- Width and left/center/right alignment handling.
- Filename placeholders `%`, `%.%`, and escaped `\%`.
- Inline Markdown in captions.
- `<<wikilink>>` caption syntax.
- Plugin-owned default CSS.
- Unit tests for caption parsing.
