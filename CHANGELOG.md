# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-06

### Added

- cURL to code conversion for Node.js (Axios), Python (Requests), Go (`net/http`), and Rust (`reqwest`)
- Tokenizer handling single quotes, double quotes, backslash escapes, and line continuations
- Parsing of `-X`/`--request`, `--url`, `-H`/`--header`, and the `-d`, `--data`, `--data-raw`, `--data-binary`, and `--data-urlencode` data flags
- Warnings for valid cURL flags that the generated code cannot reproduce
- Language tabs with keyboard navigation that remember the last selection
- Copy to clipboard with a fallback for browsers that refuse clipboard access
- Client-side syntax highlighting for the generated snippets
- A licenses page carrying the notices for the bundled code and webfont
- Static export configured for GitHub Pages under a `/decurl` base path
- Continuous integration that lints, typechecks, tests, and builds on every push and pull request, and a Pages workflow that publishes the static export from `main`

[Unreleased]: https://github.com/rezalabs/decurl/compare/v1.0.0...HEAD

[1.0.0]: https://github.com/rezalabs/decurl/releases/tag/v1.0.0
