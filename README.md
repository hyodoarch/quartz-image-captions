# Quartz Image Captions

Quartz v5 transformer compatible with the notation used by the Obsidian community plugin **Image Captions**.

The plugin is designed to run **after** Quartz's `obsidian-flavored-markdown` transformer. Quartz first resolves the Obsidian image embed, then this plugin wraps captioned images in semantic `<figure>` / `<figcaption>` HTML.

## Supported notation

```md
![[image.jpg|This is a caption]]
![[image.jpg|This is a caption|405]]
![[image.jpg|This is a caption|left]]
![[image.jpg|This is a caption|center]]
![[image.jpg|This is a caption|right|405]]
```

Standard Markdown images are also supported:

```md
![This is a caption](image.jpg)
![This is a caption|405](image.jpg)
```

### Multiple images

Multiple captioned images can be written consecutively without blank lines:

```md
![[image1.jpg|Caption 1|left|280]]
![[image2.jpg|Caption 2|left|280]]
```

Each image is converted to its own `<figure>`, allowing multiple floated images to sit side by side when space permits.


### Caption Markdown

Inline Markdown is rendered inside the caption:

```md
![[image.jpg|This has **bold text** and [a link](https://example.com)]]
```

Caption wikilinks use the Image Captions-compatible angle-bracket notation:

```md
![[image.jpg|See <<Related Note>>]]
![[image.jpg|See <<Related Note|this note>>]]
```

They are converted to internal Markdown links so Quartz's later link-resolution transformer can resolve them.

### Filename placeholders

```md
![[image.jpg|%]]    # image
![[image.jpg|%.%]]  # image.jpg
![[image.jpg|\%]]   # literal %
```

## Alignment semantics

`left`, `center`, and `right` match the original Image Captions behaviour:

- `left`: float the whole figure left
- `right`: float the whole figure right
- `center`: center the whole figure
- caption text itself is centered by default

Because left/right use floats, following text can wrap beside the figure. Multiple narrow floated figures can also sit side by side when space allows.

## Caption regex

The Obsidian plugin defaults to an empty regex. This Quartz plugin does the same.

If you use `|left`, `|center`, or `|right` and want those tokens removed from the displayed caption, configure the same regex you are using in Obsidian:

```yaml
plugins:
  - source: github:YOUR_GITHUB_ID/quartz-image-captions
    enabled: true
    order: 45
    options:
      captionRegex: "^([^|]+)"
```

## Installation

After this repository is pushed to GitHub:

```bash
npx quartz plugin add github:YOUR_GITHUB_ID/quartz-image-captions
```

Recommended configuration:

```yaml
plugins:
  - source: "@quartz-community/github-flavored-markdown"
    enabled: true
    order: 30

  - source: "@quartz-community/obsidian-flavored-markdown"
    enabled: true
    order: 40

  - source: github:YOUR_GITHUB_ID/quartz-image-captions
    enabled: true
    order: 45
    after:
      - obsidian-flavored-markdown
    options:
      captionRegex: "^([^|]+)"
```

If an existing configuration specifies `order: 35`, update it to `45`; the new
default does not override explicit orders.

## Development

Requirements:

- Node.js 22+
- npm 10.9.2+

Install and verify:

```bash
npm install
npm run check
npm run build
```

**Important:** Quartz community plugins commit the generated `dist/` directory. Run `npm run build` and commit `dist/` before publishing the repository.

## Generated HTML

A captioned image becomes approximately:

```html
<figure class="image-captions-figure image-captions-right">
  <img src="..." alt="This is a caption|right" width="405">
  <figcaption class="image-captions-caption">This is a caption</figcaption>
</figure>
```

## Compatibility / scope

v0.2.x supports standalone captioned images, multiple consecutive captioned images in the same paragraph, and Markdown links inside captions.

Existing captionless embeds such as `![[image.jpg]]` and `![[image.jpg|405]]` are left as normal images.

Supports both legacy bare images and the Obsidian image-embed wrappers used by
Quartz 5.3+. Wrapped images retain their embed classes and attributes on the
generated figure, with the image still a direct child for existing CSS selectors.

Modern Obsidian embeds whose alt text equals their original image path are treated
as captionless. Use `%` or `%.%` for an explicit filename caption.

Text wrapping around floated images is intentionally left to the site's CSS.

## License

MIT
