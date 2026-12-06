const KEYWORDS: Record<string, string[]> = {
  node: [
    "import", "from", "const", "let", "var", "async", "await", "function",
    "return", "if", "else", "try", "catch", "console", "true", "false",
    "null", "undefined", "new", "throw", "export", "default"
  ],
  python: [
    "import", "from", "def", "return", "print", "if", "else", "elif",
    "try", "except", "finally", "True", "False", "None", "class", "with",
    "as", "for", "in", "not", "and", "or", "is", "raise", "pass", "break",
    "continue", "while", "requests"
  ],
  go: [
    "package", "import", "func", "var", "if", "else", "for", "return",
    "nil", "true", "false", "defer", "err", "panic", "type", "struct",
    "interface", "string", "int", "error", "make", "new", "range", "switch",
    "case", "default", "break", "continue", "fmt", "http", "io", "strings"
  ],
  rust: [
    "use", "fn", "let", "mut", "Result", "Ok", "Err", "Box", "String",
    "if", "else", "for", "in", "return", "true", "false", "None",
    "Some", "match", "unwrap", "expect", "println", "main", "dyn",
    "impl", "struct", "enum", "as", "ref", "move", "async", "await"
  ]
};

const COMMENT_MARKERS: Record<string, string> = {
  node: "//",
  go: "//",
  rust: "//",
  python: "#"
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Comment markers inside string literals (for example the "//" in "https://")
// are not comments. Scan the line and only report a marker outside a string.
function findCommentIndex(line: string, marker: string): number {
  let quote: '"' | "'" | "`" | null = null;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];

    if (quote !== null) {
      if (character === "\\") {
        index += 1;
        continue;
      }
      if (character === quote) {
        quote = null;
      }
      continue;
    }

    if (character === '"' || character === "'" || character === "`") {
      quote = character;
      continue;
    }

    if (line.startsWith(marker, index)) {
      return index;
    }
  }

  return -1;
}

function highlightTokens(text: string, lang: string): string {
  const keywords = KEYWORDS[lang] ?? [];

  // Split into tokens: strings, numbers, identifiers, punctuation
  const parts = text.split(/(\".*?\"|'.*?'|`.*?`|\b\d+\.?\d*\b|\b[a-zA-Z_]\w*\b|[^a-zA-Z0-9_])/g);

  return parts
    .map((part) => {
      // Strings
      if (
        (part.startsWith('"') && part.endsWith('"')) ||
        (part.startsWith("'") && part.endsWith("'")) ||
        (part.startsWith("`") && part.endsWith("`"))
      ) {
        // Check if it's a template literal with interpolation; just wrap whole thing
        return `<span class="hl-string">${part}</span>`;
      }
      // Numbers
      if (/^\d+\.?\d*$/.test(part)) {
        return `<span class="hl-number">${part}</span>`;
      }
      // Keywords
      if (keywords.includes(part)) {
        return `<span class="hl-keyword">${part}</span>`;
      }
      // Builtins: http methods, common functions
      if (part === "GET" || part === "POST" || part === "PUT" || part === "DELETE" || part === "PATCH" || part === "HEAD") {
        return `<span class="hl-builtin">${part}</span>`;
      }
      return part;
    })
    .join("");
}

function highlightLine(line: string, lang: string): string {
  const marker = COMMENT_MARKERS[lang];
  const commentIndex = marker === undefined ? -1 : findCommentIndex(line, marker);

  if (commentIndex >= 0) {
    const before = escapeHtml(line.slice(0, commentIndex));
    const comment = escapeHtml(line.slice(commentIndex));
    return `${highlightTokens(before, lang)}<span class="hl-comment">${comment}</span>`;
  }

  return highlightTokens(escapeHtml(line), lang);
}

export function highlightCode(code: string, lang: string): string {
  return code
    .split("\n")
    .map((line) => highlightLine(line, lang))
    .join("\n");
}
