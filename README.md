# decurl

[![CI](https://github.com/rezalabs/decurl/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rezalabs/decurl/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/github/license/rezalabs/decurl)](LICENSE) [![Node.js](https://img.shields.io/badge/node-%3E%3D22.13-339933?logo=nodedotjs&logoColor=white)](package.json)

decurl turns a cURL command into ready-to-run code for Node.js, Python, Go, and Rust. Paste the command you copied from your browser's network tab, press **Convert**, and copy the snippet for the language you are working in.

Conversion runs in the browser only. There is no account, no upload, and no request to a server after the page has loaded, so nothing you paste leaves the tab.

**[Open the live app](https://rezalabs.github.io/decurl/)**

![decurl with a cURL command in the input panel and the generated Node.js snippet below it](docs/screenshot.png)

## Features

- Four targets: Node.js with Axios, Python with Requests, Go with `net/http`, and Rust with `reqwest`
- Parses `-X`/`--request`, `--url`, `-H`/`--header`, and the `-d`, `--data`, `--data-raw`, `--data-binary`, and `--data-urlencode` data flags
- Understands line continuations, single and double quotes, escape sequences, and multi-line commands
- Pretty-prints JSON bodies in the Node.js snippet and sends them as a JSON payload in Python
- Warns about the cURL options that change transport behaviour and have no counterpart in the generated code, such as `-k`, `--proxy`, `--cert`, `-L`, and `-u`
- Remembers the language tab you used last

## Install and run

### Prerequisites

- Node.js 22.13 or later
- npm

### From a clone

```bash
git clone https://github.com/rezalabs/decurl.git
cd decurl
npm install
npm run dev
```

The app is served at <http://localhost:57234/decurl/>. The `/decurl` prefix is the base path used for GitHub Pages deployment, so it appears locally too.

### Production build

```bash
npm run build
```

`npm run build` writes a fully static site to `out/`. That directory has to be served under the `/decurl/` prefix, which is how GitHub Pages publishes it; `next.config.ts` and `lib/site.ts` own that path. `npm run dev` is the way to look at the app locally.

### Checks

```bash
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm test            # Vitest unit tests for the converter and the highlighter
```

## Usage

1. Paste a cURL command into the input panel, or use the example command that is already there.
2. Press **Convert**, or `Ctrl`/`Cmd` + `Enter` while the input has focus.
3. Pick a language tab and press **Copy**.

Given this command:

```bash
curl -X POST 'https://api.example.com/users' \
  -H 'Content-Type: application/json' \
  -d '{"name":"Jane Doe"}'
```

the Node.js tab produces:

```js
import axios from "axios";

const response = await axios({
  method: "post",
  url: "https://api.example.com/users",
  headers: {
    "Content-Type": "application/json"
  },
  data: {
    "name": "Jane Doe"
  }
});

console.log(response.data);
```

### Generated requests are a starting point

The snippets carry the method, URL, headers, and body exactly as cURL sends them, so the language's own conventions are not applied on top. cURL options that change transport behaviour, such as `-k`, `--proxy`, `--cert`, `-L`, and `-u`, have no counterpart in the generated code, so the app lists them as warnings rather than hiding them.

## How it works

`lib/curl-converter.ts` does all of the work:

1. **Normalise** (`normalizeCurlCommand`) joins line continuations and collapses newlines that sit outside quotes.
2. **Tokenise** (`tokenizeCurlCommand`) splits the command on whitespace while honouring single quotes, double quotes, and backslash escapes.
3. **Parse** (`parseCurlCommand`) walks the tokens and records method, URL, headers, and body.
4. **Generate** (`renderNodeSnippet`, `renderPythonSnippet`, `renderGoSnippet`, `renderRustSnippet`) builds one snippet per language.

`lib/syntax-highlight.ts` highlights the generated snippets on the client. It escapes the source before wrapping tokens in spans, because the result is injected into the page.

## Project structure

```text
app/                      Next.js App Router
  layout.tsx              Metadata, fonts, structured data
  page.tsx                Converter interface
  not-found.tsx           404 page
  licenses/page.tsx       License notices for the bundled third-party work
  robots.ts, sitemap.ts   Generators for robots.txt and sitemap.xml
  globals.css             All styles, driven by CSS custom properties
lib/
  curl-converter.ts       cURL parsing and code generation
  syntax-highlight.ts     Client-side highlighting for the snippets
  site.ts                 Site origin and base path, shared by config and metadata
public/                   Static assets copied into the build as-is
docs/                     README screenshot and the source artwork for the social card
```

## Deployment

`next.config.ts` builds a static export (`output: "export"`) under the base path set in `lib/site.ts`, which is `/decurl` to match `https://rezalabs.github.io/decurl/`. Two environment variables override the deployment target without touching code:

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_ORIGIN` | `https://rezalabs.github.io` | Origin that canonical URLs, the sitemap, and Open Graph tags use |
| `NEXT_PUBLIC_BASE_PATH` | `/decurl` | Path prefix the site is served under; use `/` at a domain root |

`.github/workflows/ci.yml` lints, typechecks, tests, and builds every push and pull request, and `.github/workflows/pages.yml` publishes `out/` to GitHub Pages on pushes to `main`.

## Privacy

- No analytics, no cookies, no accounts, and no third-party scripts.
- No network request carries your cURL command anywhere; conversion is a local function call.
- The only value stored in the browser is the selected language tab, in `localStorage` under the key `decurl:activeTab`. Your cURL command is never persisted.

## Third-party notices

The third-party work bundled into the published site, and the licences of the build-only dependencies, are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Development Process

This project is built by RezaLabs with heavy assistance from large language models. Architecture, implementation, tests, and documentation are drafted through iterative prompting, and RezaLabs reviews every change before it lands.

- RezaLabs reviews and approves every commit and every release. AI proposes changes, and RezaLabs accepts, rejects, or rewrites them.
- RezaLabs owns every result. A defect is a failure of review, and RezaLabs fixes it as its own.
- The goal is deliberate: to show what AI-assisted engineering produces when it is held to strict standards of correctness, testing, and documentation.

## Contributing

RezaLabs does not accept outside contributions to this project. Pull requests, issues, and discussions are turned off.

Report security vulnerabilities privately as described in [`SECURITY.md`](./SECURITY.md).

## Support

If this project saves you time, you can support its continued development on [Ko-fi](https://ko-fi.com/rezalabs).

## License

MIT License: see [`LICENSE`](./LICENSE).

Copyright (c) 2026 RezaLabs
