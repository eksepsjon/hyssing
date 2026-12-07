# Hyssing

Small developer utilities that run entirely in the browser — no server, and your data never leaves the page.

- **Pipeline** – all text editing happens here, as a node graph: each node transforms its input and feeds the next. Start from text, the current time or a URL (fetched only when you click Fetch, and only from sites that allow cross-origin requests; body, status and headers are separate outputs), then:
  - **Encode / Decode** – Base64 (standard or URL-safe), JWT decode
  - **Format / Minify** – validate, format and minify JSON and XML; tidy Markdown with Prettier
  - **Lines** – sort (A→Z, Z→A, natural number order, per-language alphabet such as Norwegian æ ø å), remove duplicates, keep only duplicates, shuffle, reverse, remove empty lines, trim, change case, filter by regex, regex find-and-replace with capture groups, split into lines at a separator (text or regex) and join lines with a separator; `\n`, `\t`, `\r`, `\\` and `\uXXXX` in a replacement or separator become the characters they stand for (on by default)
  - **JSON** – get by path, map over arrays with a path or a `{field.path}` template, pick fields, filter, sort, keys, length, to CSV, lines to array, escape/unescape
  - **Time** – format dates in any time zone
  - branch, merge with Concat, inspect any node in the viewer, and share a pipeline as a link or Base64 string
- **Diff** – compare two texts line by line with changed words highlighted (ignore case or whitespace, copy as a unified patch), or two JSON documents structurally: a list of added, removed and changed values by path, ignoring key order and optionally array order
- **JWT** – decode, check expiry, verify signatures (HS/RS/PS/ES with a secret, PEM or JWK) and sign HS256/384/512 tokens
- **GeoJSON** – render on a map with a bundled offline world outline; OpenStreetMap tiles are opt-in
- **Elo** – rank a list (one item per line) by answering “A or B?”; a live table shows each item’s rating, a 95% confidence margin and wins–losses–ties. Uses Glicko (Elo with uncertainty), picks the most informative pairs, supports ties, skip, undo and keyboard shortcuts, and is saved in the browser
- **Time** – live clock in Unix seconds/ms, ISO 8601, RFC 2822, ISO week and any time zone, plus a timestamp/date converter

Built with React + Vite.

```sh
npm install
npm run dev      # start the dev server
npm test         # run unit tests
npm run build    # production build into dist/
npm run preview  # serve the production build
```

The previous Vue version of this project is preserved at the `vue-legacy` tag.

## Deployment

Every push and pull request is linted, tested and built by
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Pushes to `main` are
then published to GitHub Pages (repo **Settings → Pages → Source: GitHub Actions**).
