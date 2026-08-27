# Next steps before the first GitHub push

1. Create an empty GitHub repository named `quartz-image-captions`.
2. Copy this project into the local repository.
3. Replace `YOUR_GITHUB_ID` in `README.md` after deciding the repository owner.
4. Run:

   ```bash
   npm install
   npm run format:write
   npm run check
   npm run build
   ```

5. Confirm that `package-lock.json` and the generated `dist/` files exist.
6. Commit **including `dist/`**.
7. Push to GitHub.
8. Install it into a Quartz test site with:

   ```bash
   npx quartz plugin add github:YOUR_GITHUB_ID/quartz-image-captions
   ```

9. Put it after `obsidian-flavored-markdown` and before `github-flavored-markdown`; order `35` is the intended default.
10. First test only these four cases:

    ```md
    ![[image.jpg]]
    ![[image.jpg|405]]
    ![[image.jpg|日本語キャプション]]
    ![[image.jpg|日本語キャプション|405]]
    ```

11. After those pass, test `left`, `center`, `right`, `%`, Markdown links, and `<<wikilinks>>`.
