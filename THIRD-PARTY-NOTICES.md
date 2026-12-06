# Third-party notices

decurl itself is MIT licensed; see [LICENSE](LICENSE). This file records the third-party work the project carries and the terms each one asks to travel with it.

## Redistributed in the published site

The static export in `out/` bundles the following. Each is licensed under the MIT terms reproduced verbatim in [LICENSE](LICENSE), with the copyright line listed here.

| Component | Copyright | License |
| --- | --- | --- |
| [Next.js](https://github.com/vercel/next.js) | Copyright (c) 2025 Vercel, Inc. | MIT |
| [React](https://github.com/facebook/react) | Copyright (c) Meta Platforms, Inc. and affiliates. | MIT |
| [React DOM](https://github.com/facebook/react) | Copyright (c) Meta Platforms, Inc. and affiliates. | MIT |
| [styled-jsx](https://github.com/vercel/styled-jsx) | Copyright (c) 2016-present Vercel, Inc. | MIT |

Each package also ships its own license file, at `node_modules/<package>/LICENSE` (Next.js and styled-jsx use `license.md`) after `npm install`.

### JetBrains Mono

The site self-hosts the JetBrains Mono webfont, fetched at build time by `next/font/google`.

- Copyright 2020 The JetBrains Mono Project Authors (<https://github.com/JetBrains/JetBrainsMono>)
- Licensed under the SIL Open Font License, Version 1.1: <https://openfontlicense.org>

## Not redistributed

The development toolchain resolves 470 packages, whose license fields are recorded in `package-lock.json`. The copyleft ones and their platform binaries stay in the build and never reach the browser bundle:

- `lightningcss` and its platform binaries are MPL-2.0. They transform CSS during the build, and are unmodified.
- `axe-core` is MPL-2.0, and supplies the accessibility rule data that the ESLint configuration checks against.
- `@img/sharp-libvips-*` is LGPL-3.0-or-later, and `sharp` is Apache-2.0; the platform-specific `@img/sharp-*` binaries combine `Apache-2.0` with `LGPL-3.0-or-later`. Next.js uses them for image optimization, which this site does not enable (`images.unoptimized` with a static export).
- `caniuse-lite` is CC-BY-4.0 and informs browserslist at build time.

The remaining packages are permissively licensed: MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, BlueOak-1.0.0, 0BSD, and CC0-1.0.
