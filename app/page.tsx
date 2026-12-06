"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { convertCurlToSnippets } from "@/lib/curl-converter";
import { highlightCode } from "@/lib/syntax-highlight";
import { sitePath } from "@/lib/site";
import type { GeneratedSnippet } from "@/lib/curl-converter";

/* ── Default Input ──────────────────────────────────────────── */
const DEFAULT_CURL = `curl -X POST 'https://api.example.com/users' \\\n  -H 'Authorization: Bearer MY_API_KEY' \\\n  -H 'Content-Type: application/json' \\\n  -d '{"name":"Jane Doe", "email": "jane@example.com", "active": true}'`;

const REPOSITORY_URL = "https://github.com/rezalabs/decurl";
const TAB_PANEL_ID = "language-panel";
const SHORTCUT_HINT = "Ctrl/⌘ + Enter";

/* ── Language Tabs ──────────────────────────────────────────── */
interface LangTab {
  id: string;
  label: string;
}

const LANG_TABS: LangTab[] = [
  { id: "node", label: "Node.js" },
  { id: "python", label: "Python" },
  { id: "go", label: "Go" },
  { id: "rust", label: "Rust" }
];

const DEFAULT_LANG = LANG_TABS[0].id;

function tabId(lang: string): string {
  return `language-tab-${lang}`;
}

function isKnownLang(value: string): boolean {
  return LANG_TABS.some((tab) => tab.id === value);
}

/* ── Active Tab Storage ─────────────────────────────────────── */
// The selected tab lives in localStorage, which is an external store: reading it
// during render would make the server and client markup disagree, and synchronising
// it from an effect would render twice. useSyncExternalStore reads it once the client
// takes over and keeps other tabs of the same page in step via the storage event.
const TAB_STORAGE_KEY = "decurl:activeTab";
const TAB_STORAGE_EVENT = "decurl:tabchange";

function readStoredTab(): string {
  try {
    const stored = window.localStorage.getItem(TAB_STORAGE_KEY);
    if (stored !== null && isKnownLang(stored)) {
      return stored;
    }
  } catch {
    // localStorage unavailable (private browsing, quota exceeded)
  }
  return DEFAULT_LANG;
}

function getServerTab(): string {
  return DEFAULT_LANG;
}

function subscribeToStoredTab(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(TAB_STORAGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(TAB_STORAGE_EVENT, onStoreChange);
  };
}

function persistActiveTab(lang: string): void {
  try {
    window.localStorage.setItem(TAB_STORAGE_KEY, lang);
  } catch {
    // localStorage unavailable (private browsing, quota exceeded)
  }
  window.dispatchEvent(new Event(TAB_STORAGE_EVENT));
}

/* ── Home Page ──────────────────────────────────────────────── */
export default function HomePage() {
  const [input, setInput] = useState(DEFAULT_CURL);
  const [submittedInput, setSubmittedInput] = useState(DEFAULT_CURL);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [dismissedError, setDismissedError] = useState(false);
  const tabListRef = useRef<HTMLDivElement>(null);

  const activeLang = useSyncExternalStore(subscribeToStoredTab, readStoredTab, getServerTab);

  const conversion = useMemo(() => convertCurlToSnippets(submittedInput), [submittedInput]);

  const snippetMap = useMemo(() => {
    const map: Record<string, GeneratedSnippet> = Object.create(null);
    for (const s of conversion.snippets) {
      const id = s.id.replace(/-axios$/, "").replace(/-requests$/, "").replace(/-net-http$/, "").replace(/-reqwest$/, "");
      map[id] = s;
    }
    return map;
  }, [conversion.snippets]);

  const activeSnippet = snippetMap[activeLang] ?? conversion.snippets[0];

  const hasOutput = conversion.snippets.length > 0 && conversion.error === null;

  function selectTab(lang: string): void {
    persistActiveTab(lang);
    setCopied(false);
    setCopyError(false);
  }

  async function handleCopy(): Promise<void> {
    if (!activeSnippet) return;
    setCopyError(false);
    const text = activeSnippet.code;

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1200);
        return;
      } catch {
        // Fall through to fallback
      }
    }

    // Fallback for older browsers or clipboard permission denied
    let textarea: HTMLTextAreaElement | null = null;
    try {
      textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      if (!document.execCommand("copy")) {
        throw new Error("document.execCommand returned false");
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopyError(true);
      window.setTimeout(() => setCopyError(false), 3000);
    } finally {
      textarea?.remove();
    }
  }

  function handleConvert(): void {
    setSubmittedInput(input);
    setCopied(false);
    setCopyError(false);
    setDismissedError(false);
  }

  function handleClear(): void {
    setInput("");
  }

  function handleReset(): void {
    setInput(DEFAULT_CURL);
    setSubmittedInput(DEFAULT_CURL);
    setCopied(false);
    setCopyError(false);
    setDismissedError(false);
  }

  /* Keyboard shortcut: Ctrl+Enter / Cmd+Enter to submit */
  function handleKeyDown(event: React.KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      handleConvert();
    }
  }

  /* A tablist moves selection with the arrow keys and keeps a single tab stop. */
  function handleTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    const currentIndex = LANG_TABS.findIndex((tab) => tab.id === activeLang);
    if (currentIndex === -1) return;

    let nextIndex: number;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % LANG_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + LANG_TABS.length) % LANG_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = LANG_TABS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextTab = LANG_TABS[nextIndex];
    selectTab(nextTab.id);
    tabListRef.current?.querySelector<HTMLButtonElement>(`#${tabId(nextTab.id)}`)?.focus();
  }

  const charCount = input.length;

  return (
    <div className="page">
      {/* ── Header ── */}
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

      {/* ── Main ── */}
      <main className="main">
        {/* Input Panel */}
        <section className="terminal-card" aria-label="cURL command input">
          <div className="terminal-card-header">
            <span className="label">curl input</span>
            <span className="dots">
              <span className="dot dot-red" />
              <span className="dot dot-yellow" />
              <span className="dot dot-green" />
            </span>
          </div>
          <div className="terminal-input-area">
            <span className="terminal-prompt" aria-hidden="true">$</span>
            <textarea
              id="curl-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              placeholder="curl https://api.example.com/endpoint -H ..."
              aria-label="cURL command"
            />
          </div>
          <div className="terminal-card-footer">
            <button type="button" className="btn-convert" onClick={handleConvert}>
              Convert
            </button>
            <button
              type="button"
              className="btn-clear-input"
              onClick={handleClear}
              aria-label="Clear input"
              title="Clear input"
            >
              Clear
            </button>
            <button
              type="button"
              className="btn-reset-input"
              onClick={handleReset}
              aria-label="Reset to example"
              title="Reset to example"
            >
              Reset
            </button>
            <span className="status-hint">{SHORTCUT_HINT} to run</span>
          </div>
          {conversion.error !== null && !dismissedError && (
            <p className="error-message" role="alert">
              <span>{conversion.error}</span>
              <button
                type="button"
                className="error-dismiss"
                onClick={() => setDismissedError(true)}
                aria-label="Dismiss error"
              >
                &times;
              </button>
            </p>
          )}
          {conversion.warnings.length > 0 && (
            <div className="warnings-list" role="status">
              {conversion.warnings.map((w, i) => (
                <p key={i} className="warning-message">{w}</p>
              ))}
            </div>
          )}
          <div className="terminal-card-char-count" aria-live="polite">
            {charCount.toLocaleString()} character{charCount !== 1 ? "s" : ""}
          </div>
        </section>

        {/* Output Panel */}
        <section className="output-card" aria-label="Generated code output">
          <div
            className="output-card-header"
            role="tablist"
            aria-label="Programming language"
            ref={tabListRef}
            onKeyDown={handleTabKeyDown}
          >
            {LANG_TABS.map((tab) => (
              <button
                key={tab.id}
                id={tabId(tab.id)}
                type="button"
                role="tab"
                aria-selected={activeLang === tab.id}
                aria-controls={TAB_PANEL_ID}
                tabIndex={activeLang === tab.id ? 0 : -1}
                className={`tab-btn${activeLang === tab.id ? " active" : ""}`}
                onClick={() => selectTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {hasOutput && activeSnippet ? (
            <div
              id={TAB_PANEL_ID}
              role="tabpanel"
              aria-labelledby={tabId(activeLang)}
              tabIndex={0}
            >
              <div className="output-card-toolbar">
                <span className="output-lang-label">
                  {activeSnippet.title}
                </span>
                <button
                  type="button"
                  className={`btn-copy${copied ? " copied" : ""}${copyError ? " copy-error" : ""}`}
                  onClick={handleCopy}
                >
                  {copyError ? "Copy failed" : copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre>
                <code
                  dangerouslySetInnerHTML={{
                    __html: highlightCode(activeSnippet.code, activeLang)
                  }}
                />
              </pre>
            </div>
          ) : (
            <div
              id={TAB_PANEL_ID}
              role="tabpanel"
              aria-labelledby={tabId(activeLang)}
              className="empty-state"
            >
              {conversion.error
                ? "Fix the error above to see generated code."
                : "Enter a cURL command and click Convert to generate code snippets."}
            </div>
          )}
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="footer">
        <span>decurl</span>
        <span className="footer-divider" aria-hidden="true">/</span>
        <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">
          GitHub
        </a>
        <span className="footer-divider" aria-hidden="true">/</span>
        {/* A plain anchor performs a full document load, which is how a static export serves a nested route. */}
        <a href={sitePath("/licenses/")}>Licenses</a>
        <span className="footer-divider" aria-hidden="true">/</span>
        <span>MIT License</span>
      </footer>
    </div>
  );
}
