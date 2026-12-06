// The site is published as a GitHub Pages project site, so every URL it emits has to
// carry the repository path. Hosting the same export at a domain root means setting
// NEXT_PUBLIC_BASE_PATH to "/" and NEXT_PUBLIC_SITE_ORIGIN to that origin.
const DEFAULT_SITE_ORIGIN = "https://rezalabs.github.io";
const DEFAULT_BASE_PATH = "/decurl";

const siteOrigin = (process.env.NEXT_PUBLIC_SITE_ORIGIN ?? DEFAULT_SITE_ORIGIN).replace(/\/+$/, "");

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? DEFAULT_BASE_PATH;

export const SITE_URL = `${siteOrigin}${BASE_PATH === "/" ? "" : BASE_PATH}`;

/** Absolute path on this site, with the deployment base path included. */
export function sitePath(path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return BASE_PATH === "/" ? suffix : `${BASE_PATH}${suffix}`;
}
