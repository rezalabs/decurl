import Link from "next/link";
import type { Metadata } from "next";
import { SITE_URL, sitePath } from "@/lib/site";

const REPOSITORY_URL = "https://github.com/rezalabs/decurl";

const MIT_TEXT = `MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

const OFL_TEXT = `SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007

PREAMBLE

The goals of the Open Font License (OFL) are to stimulate worldwide development of collaborative font projects, to support the font creation efforts of academic and linguistic communities, and to provide a free and open framework in which fonts may be shared and improved in partnership with others.

The OFL allows the licensed fonts to be used, studied, modified and redistributed freely as long as they are not sold by themselves. The fonts, including any derivative works, can be bundled, embedded, redistributed and/or sold with any software provided that any reserved names are not used by derivative works. The fonts and derivatives, however, cannot be released under any other type of license. The requirement for fonts to remain under this license does not apply to any document created using the fonts or their derivatives.

DEFINITIONS

“Font Software” refers to the set of files released by the Copyright Holder(s) under this license and clearly marked as such. This may include source files, build scripts and documentation.

“Reserved Font Name” refers to any names specified as such after the copyright statement(s).

“Original Version” refers to the collection of Font Software components as distributed by the Copyright Holder(s).

“Modified Version” refers to any derivative made by adding to, deleting, or substituting – in part or in whole – any of the components of the Original Version, by changing formats or by porting the Font Software to a new environment.

“Author” refers to any designer, engineer, programmer, technical writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS

Permission is hereby granted, free of charge, to any person obtaining a copy of the Font Software, to use, study, copy, merge, embed, modify, redistribute, and sell modified and unmodified copies of the Font Software, subject to the following conditions:

Neither the Font Software nor any of its individual components, in Original or Modified Versions, may be sold by itself.

Original or Modified Versions of the Font Software may be bundled, redistributed and/or sold with any software, provided that each copy contains the above copyright notice and this license. These can be included either as stand-alone text files, human-readable headers or in the appropriate machine-readable metadata fields within text or binary files as long as those fields can be easily viewed by the user.

No Modified Version of the Font Software may use the Reserved Font Name(s) unless explicit written permission is granted by the corresponding Copyright Holder. This restriction only applies to the primary font name as presented to the users.

The name(s) of the Copyright Holder(s) or the Author(s) of the Font Software shall not be used to promote, endorse or advertise any Modified Version, except to acknowledge the contribution(s) of the Copyright Holder(s) and the Author(s) or with their explicit written permission.

The Font Software, modified or unmodified, in part or in whole, must be distributed entirely under this license, and must not be distributed under any other license. The requirement for fonts to remain under this license does not apply to any document created using the Font Software.

TERMINATION

This license becomes null and void if any of the above conditions are not met.

DISCLAIMER

THE FONT SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE FONT SOFTWARE.`;

export const metadata: Metadata = {
  title: "Licenses | decurl",
  description:
    "The MIT license of decurl and the licenses of the third-party code and webfont bundled into the published site.",
  alternates: { canonical: `${SITE_URL}/licenses/` },
  openGraph: {
    title: "Licenses | decurl",
    description:
      "The MIT license of decurl and the licenses of the third-party code and webfont bundled into the published site.",
    url: `${SITE_URL}/licenses/`,
    siteName: "decurl",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "decurl - cURL to Code Converter"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "Licenses | decurl",
    description:
      "The MIT license of decurl and the licenses of the third-party code and webfont bundled into the published site.",
    images: [`${SITE_URL}/og-image.png`]
  }
};

export default function LicensesPage() {
  return (
    <div className="page">
      <header className="header">
        <Link className="brand" href="/">
          <svg className="brand-icon" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <path d="M9 6C5 6 3 8.5 3 12v4c0 3.5 2 6 6 6" stroke="#C89D3C" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M19 6c4 0 6 2.5 6 6v4c0 3.5-2 6-6 6" stroke="#E8E6E3" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          decurl
        </Link>
        <div className="header-actions">
          <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
      </header>

      <main className="legal">
        <h1>Licenses</h1>
        <p>
          decurl is MIT licensed. The published site also bundles third-party code and a
          webfont, and this page carries the notices those licenses require to travel with
          every copy.
        </p>

        <h2>decurl</h2>
        <p>
          MIT License, copyright (c) 2026 RezaLabs. The full text is in{" "}
          <a href={`${REPOSITORY_URL}/blob/main/LICENSE`}>LICENSE</a>.
        </p>

        <h2>Bundled in the published site</h2>
        <ul>
          <li>Next.js, copyright (c) 2025 Vercel, Inc., MIT</li>
          <li>React, copyright (c) Meta Platforms, Inc. and affiliates, MIT</li>
          <li>React DOM, copyright (c) Meta Platforms, Inc. and affiliates, MIT</li>
          <li>styled-jsx, copyright (c) 2016-present Vercel, Inc., MIT</li>
        </ul>
        <p>The MIT terms below apply to each of them.</p>

        <h3>MIT License</h3>
        <pre>{MIT_TEXT}</pre>

        <h2>JetBrains Mono</h2>
        <p>
          Copyright 2020 The JetBrains Mono Project Authors (
          <a href="https://github.com/JetBrains/JetBrainsMono">github.com/JetBrains/JetBrainsMono</a>
          ). Licensed under the SIL Open Font License, Version 1.1.
        </p>

        <h3>SIL Open Font License</h3>
        <pre>{OFL_TEXT}</pre>
      </main>

      <footer className="footer">
        <span>decurl</span>
        <span className="footer-divider" aria-hidden="true">/</span>
        <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">
          GitHub
        </a>
        <span className="footer-divider" aria-hidden="true">/</span>
        {/* A plain anchor performs a full document load, which is how a static export serves a nested route. */}
        <a href={sitePath("/")}>Converter</a>
      </footer>
    </div>
  );
}
