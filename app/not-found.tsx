import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "404 | decurl",
  description: "The page you are looking for does not exist or has been moved."
};

export default function NotFound() {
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
      </header>

      <main className="error-page">
        <h1>404</h1>
        <p>The page you are looking for does not exist or has been moved.</p>
        <p>
          <Link href="/">Return to converter</Link>
        </p>
      </main>
    </div>
  );
}
