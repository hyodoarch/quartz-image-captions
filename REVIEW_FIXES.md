# Source review fixes

This revision was rebuilt against the current Quartz v5 community plugin template and current `obsidian-flavored-markdown` source.

Key fixes:

1. Added `types/globals.d.ts` so TypeScript/DTS generation understands `*.scss` imports. The official plugin template includes the same declaration pattern.
2. Changed figcaption children from HAST `RootContent[]` to `ElementContent[]`, which is the type required by an HAST `Element`.
3. Guarded the single child lookup under `noUncheckedIndexedAccess`, removing the possible `undefined` error.
4. Included the `types` directory in both TypeScript configs.
5. Removed the unused `@quartz-community/utils` dependency and used the published `@quartz-community/types@^0.3.0` package to avoid the source-only GitHub dependency resolution issue encountered during local build.
6. Kept Image Captions after ObsidianFlavoredMarkdown: Quartz's current OMF transformer parses image aliases into `alt`, `width`, and `height` HAST properties before this plugin runs.
