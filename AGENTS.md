# AGENTS.md

Instructions for AI coding agents working in this repository.

## What this project is

decurl is a browser-only converter from cURL commands to code snippets for Node.js, Python, Go, and Rust. Next.js App Router with React 19 and TypeScript. No server, no API, no external service: the site is a static export published to GitHub Pages.

## Commands

```bash
npm install
npm run dev       # http://localhost:57234/decurl/ - the base path applies in dev too
npm run build     # static export into out/, served under /decurl/ by GitHub Pages
npm run lint      # eslint .
npm run typecheck # tsc --noEmit
npm test          # vitest run
```

`npm run dev` is the way to look at the app locally. There is no server to start: `output: "export"` writes `out/`, and that directory expects the `/decurl` path prefix that GitHub Pages provides, so a plain `serve out` at the domain root cannot render it.

## Structure

```text
app/layout.tsx          Metadata, font, structured data
app/page.tsx            Converter UI; the only client component
app/globals.css         Every style, using CSS custom properties from :root
app/robots.ts           robots.txt generator
app/sitemap.ts          sitemap.xml generator
app/not-found.tsx       404 page
app/licenses/page.tsx   License notices page
lib/curl-converter.ts   Normalise, tokenise, parse, and render
lib/syntax-highlight.ts HTML escaping and token highlighting for the output pane
lib/site.ts             Site origin and base path
lib/*.test.ts           Vitest suites
```

## Conventions

- Conversion logic stays framework-free in `lib/curl-converter.ts`. It is pure TypeScript and is tested directly, so do not import React or Next.js there.
- Every snippet renderer returns a complete, runnable program. Keep the generated code valid for its language and indented as that language expects.
- Cells of generated code are injected with `dangerouslySetInnerHTML`, so anything from `lib/syntax-highlight.ts` must stay escaped. Never pass unescaped user input into the highlighter.
- Styles belong in `app/globals.css`. There are no CSS modules and no CSS-in-JS.
- `lib/site.ts` is the single source of the deployment URL and path: it owns `BASE_PATH` and `SITE_URL`, `next.config.ts` reads `BASE_PATH`, and metadata builds absolute paths through `sitePath()`. Any new asset or absolute URL in metadata must go through `sitePath()` or it breaks under the GitHub Pages path. `NEXT_PUBLIC_SITE_ORIGIN` and `NEXT_PUBLIC_BASE_PATH` override both defaults.

## Adding a language target

1. Add `renderXSnippet(request: ParsedCurlRequest): string` next to the existing renderers.
2. Push a snippet with id `<language>-<library>` into the array in `convertCurlToSnippets`.
3. Add the tab to `LANG_TABS` in `app/page.tsx`, and extend the suffix-stripping `.replace()` chain in `snippetMap` so the tab id matches the snippet id. A mismatch leaves the panel empty.
4. Add the language's keywords to `KEYWORDS` in `lib/syntax-highlight.ts` and its comment marker to `COMMENT_MARKERS`, or the output pane renders it unhighlighted.
5. Add unit tests covering the rendered output, including the indentation of nested values.

## Gotchas

- `parseCurlCommand` auto-prepends `https://` to a bare host token and switches the method to POST when a body is present without `-X`. Both behaviours are covered by tests; change them deliberately.
- Headers are stored in an `Object.create(null)` map so a header named `__proto__` survives. Keep it that way.
- The app is prerendered on the server and hydrated in the browser. Reading `window` or `localStorage` during render breaks hydration, which is why the active tab is read through `useSyncExternalStore`.
- The test runner config is `vitest.config.mts`, not `.ts`, so Vite loads it as ESM.
- `.github/workflows/ci.yml` lints, typechecks, tests, and builds every push and pull request, `pages.yml` deploys `out/` to GitHub Pages from `main`, and `security.yml` audits dependencies weekly. Every action is pinned by commit SHA, so changing one is a deliberate edit.
- The GitHub Pages project site serves at the repository name, `https://rezalabs.github.io/decurl/`, and Pages paths are case-sensitive. `lib/site.ts` owns the matching `/decurl` base path; a different casing breaks every asset URL.
- With Next.js 16.5.0 a client-side `<Link>` to a nested route renders an empty page from the static export: the router requests `licenses/__next.licenses.__PAGE__.txt`, and the export writes that payload to `licenses/__next.licenses/__PAGE__.txt`. The footer links between the converter and `app/licenses` are plain anchors built with `sitePath()` for that reason.
- `.pi/` holds agent tooling state and is ignored by git and by ESLint.
