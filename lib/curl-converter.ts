export interface ParsedCurlRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | null;
  jsonBody: unknown | null;
}

export interface GeneratedSnippet {
  id: string;
  title: string;
  language: string;
  code: string;
}

export interface ConversionResult {
  request: ParsedCurlRequest | null;
  snippets: GeneratedSnippet[];
  error: string | null;
  warnings: string[];
}

const DEFAULT_METHOD = "GET";
const MAX_INPUT_LENGTH = 500_000;

const VALID_METHODS = new Set([
  "GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS",
  "CONNECT", "TRACE"
]);

const DATA_FLAGS = new Set([
  "-d",
  "--data",
  "--data-raw",
  "--data-binary",
  "--data-urlencode"
]);

const UNSUPPORTED_FLAGS = new Set([
  "-v", "--verbose", "-s", "--silent", "-k", "--insecure",
  "-L", "--location", "-u", "--user", "-b", "--cookie",
  "-c", "--cookie-jar", "-e", "--referer", "-A", "--user-agent",
  "-o", "--output", "-O", "--remote-name", "-w", "--write-out",
  "--compressed", "-C", "--continue-at", "-m", "--max-time",
  "--connect-timeout", "-n", "--netrc", "--proxy", "--cacert",
  "--capath", "--cert", "--key", "--retry", "--retry-delay",
  "--max-redirs", "-f", "--fail", "-i", "--include",
  "-N", "--no-buffer", "-q", "--disable", "-S", "--show-error",
  "-T", "--upload-file", "--form", "-F", "-G", "--get",
  "-r", "--range", "-x", "--proxy", "--resolve",
  "--http1.0", "--http1.1", "--http2", "--http3",
  "--no-keepalive", "--tcp-fastopen", "--tlsv1.2", "--tlsv1.3",
  "--tls-max", "--tls13-ciphers", "--ciphers"
]);

// Subset of UNSUPPORTED_FLAGS that consume the following token as their value.
// The parser must skip that token so it cannot be mistaken for the request URL.
const UNSUPPORTED_FLAGS_WITH_VALUES = new Set([
  "-u", "--user", "-b", "--cookie", "-c", "--cookie-jar",
  "-e", "--referer", "-A", "--user-agent", "-o", "--output",
  "-w", "--write-out", "-C", "--continue-at", "-m", "--max-time",
  "--connect-timeout", "-x", "--proxy", "--cacert", "--capath",
  "--cert", "--key", "--retry", "--retry-delay", "--max-redirs",
  "-T", "--upload-file", "-F", "--form", "-r", "--range",
  "--resolve", "--tls-max", "--tls13-ciphers", "--ciphers"
]);

export function normalizeCurlCommand(command: string): string {
  let result = "";
  let activeQuote: "'" | '"' | null = null;
  let isEscaped = false;

  for (let index = 0; index < command.length; index += 1) {
    const character = command[index];

    if (isEscaped) {
      result += `\\${character}`;
      isEscaped = false;
      continue;
    }

    // A backslash escapes the next character, and a backslash directly before a
    // newline is a line continuation. Single quotes disable both behaviors because
    // backslashes are literal inside them.
    if (character === "\\" && activeQuote !== "'") {
      const nextCharacter = command[index + 1];
      if (nextCharacter === "\n") {
        result += " ";
        index += 1;
        continue;
      }
      if (nextCharacter === "\r" && command[index + 2] === "\n") {
        result += " ";
        index += 2;
        continue;
      }
      isEscaped = true;
      continue;
    }

    if (activeQuote !== null) {
      if (character === activeQuote) {
        activeQuote = null;
      }
      result += character;
      continue;
    }

    if (character === "'" || character === '"') {
      activeQuote = character;
      result += character;
      continue;
    }

    // Newlines outside quotes separate the arguments of a one-line command.
    // Newlines inside quotes are literal content and must be preserved.
    if (character === "\n") {
      result += " ";
      continue;
    }

    if (character === "\r") {
      if (command[index + 1] === "\n") {
        index += 1;
      }
      result += " ";
      continue;
    }

    result += character;
  }

  if (isEscaped) {
    result += "\\";
  }

  return result.trim();
}

export function tokenizeCurlCommand(command: string): string[] {
  const tokens: string[] = [];
  let currentToken = "";
  let activeQuote: "'" | '"' | null = null;
  let isEscaped = false;

  for (const character of command) {
    if (isEscaped) {
      currentToken += character;
      isEscaped = false;
      continue;
    }

    if (character === "\\" && activeQuote !== "'") {
      isEscaped = true;
      continue;
    }

    if (activeQuote !== null) {
      if (character === activeQuote) {
        activeQuote = null;
      } else {
        currentToken += character;
      }
      continue;
    }

    if (character === "'" || character === '"') {
      activeQuote = character;
      continue;
    }

    if (/\s/.test(character)) {
      if (currentToken.length > 0) {
        tokens.push(currentToken);
        currentToken = "";
      }
      continue;
    }

    currentToken += character;
  }

  if (isEscaped) {
    currentToken += "\\";
  }

  if (currentToken.length > 0) {
    tokens.push(currentToken);
  }

  return tokens;
}

export function takeInlineValue(token: string, shortFlag: string, longFlag: string): string | null {
  if (token.startsWith(`${longFlag}=`)) {
    return token.slice(longFlag.length + 1);
  }

  if (!shortFlag.startsWith("--") && token.startsWith(shortFlag) && token.length > shortFlag.length) {
    return token.slice(shortFlag.length);
  }

  return null;
}

export function parseHeader(headerValue: string, headers: Record<string, string>): void {
  const separatorIndex = headerValue.indexOf(":");
  if (separatorIndex <= 0) {
    return;
  }

  const headerName = headerValue.slice(0, separatorIndex).trim();
  const headerContent = headerValue.slice(separatorIndex + 1).trim();

  if (headerName.length === 0) {
    return;
  }

  headers[headerName] = headerContent;
}

export function parseJsonBody(body: string | null): unknown | null {
  if (body === null) {
    return null;
  }

  const trimmedBody = body.trim();
  const mightBeJson =
    (trimmedBody.startsWith("{") && trimmedBody.endsWith("}")) ||
    (trimmedBody.startsWith("[") && trimmedBody.endsWith("]"));

  if (!mightBeJson) {
    return null;
  }

  try {
    return JSON.parse(trimmedBody);
  } catch {
    return null;
  }
}

export function detectUnsupportedFlags(input: string): string[] {
  const normalized = normalizeCurlCommand(input);
  const tokens = tokenizeCurlCommand(normalized);
  const seen = new Set<string>();
  const warnings: string[] = [];

  for (const token of tokens) {
    const flag = token.split("=")[0];
    if (UNSUPPORTED_FLAGS.has(flag) && !seen.has(flag)) {
      seen.add(flag);
      warnings.push(`Flag ${flag} is not reflected in the generated code snippets.`);
    }
  }

  return warnings;
}

export function parseCurlCommand(input: string): ParsedCurlRequest | null {
  const normalizedInput = normalizeCurlCommand(input);
  if (!normalizedInput.startsWith("curl")) {
    return null;
  }

  const tokens = tokenizeCurlCommand(normalizedInput);
  if (tokens.length === 0 || tokens[0] !== "curl") {
    return null;
  }

  const headers: Record<string, string> = Object.create(null);
  let method = DEFAULT_METHOD;
  let url = "";
  let body: string | null = null;

  for (let index = 1; index < tokens.length; index += 1) {
    const token = tokens[index];

    if (token === "-X" || token === "--request") {
      const nextValue = tokens[index + 1];
      if (nextValue !== undefined) {
        method = nextValue.toUpperCase();
        index += 1;
      }
      continue;
    }

    const inlineMethod = takeInlineValue(token, "-X", "--request");
    if (inlineMethod !== null && inlineMethod.length > 0) {
      method = inlineMethod.toUpperCase();
      continue;
    }

    if (token === "--url") {
      const nextValue = tokens[index + 1];
      if (nextValue !== undefined) {
        url = nextValue;
        index += 1;
      }
      continue;
    }

    const inlineUrl = takeInlineValue(token, "--url", "--url");
    if (inlineUrl !== null && inlineUrl.length > 0) {
      url = inlineUrl;
      continue;
    }

    if (token === "-H" || token === "--header") {
      const nextValue = tokens[index + 1];
      if (nextValue !== undefined) {
        parseHeader(nextValue, headers);
        index += 1;
      }
      continue;
    }

    const inlineHeader = takeInlineValue(token, "-H", "--header");
    if (inlineHeader !== null && inlineHeader.length > 0) {
      parseHeader(inlineHeader, headers);
      continue;
    }

    if (DATA_FLAGS.has(token)) {
      const nextValue = tokens[index + 1];
      if (nextValue !== undefined) {
        body = body === null ? nextValue : `${body}&${nextValue}`;
        index += 1;
      }
      continue;
    }

    if (token === "-I" || token === "--head") {
      method = "HEAD";
      continue;
    }

    const dataToken = [...DATA_FLAGS].find((flag) => token.startsWith(`${flag}=`));
    if (dataToken !== undefined) {
      const inlineBody = token.slice(dataToken.length + 1);
      body = body === null ? inlineBody : `${body}&${inlineBody}`;
      continue;
    }

    if (UNSUPPORTED_FLAGS_WITH_VALUES.has(token)) {
      if (tokens[index + 1] !== undefined) {
        index += 1;
      }
      continue;
    }

    if (token.startsWith("http://") || token.startsWith("https://")) {
      url = token;
      continue;
    }

    if (url.length === 0 && !token.startsWith("-") && token.includes(".") && !token.includes(" ")) {
      url = `https://${token}`;
    }
  }

  if (body !== null && method === DEFAULT_METHOD) {
    method = "POST";
  }

  const jsonBody = parseJsonBody(body);
  return {
    method,
    url,
    headers,
    body,
    jsonBody
  };
}

// JSON.stringify indents only the lines it generates, so a value nested inside a snippet
// needs the surrounding indentation applied to every line after the first one.
function indentBlock(value: string, indent: string): string {
  return value.split("\n").join(`\n${indent}`);
}

export function renderNodeSnippet(request: ParsedCurlRequest): string {
  const bodyValue =
    request.jsonBody !== null
      ? indentBlock(JSON.stringify(request.jsonBody, null, 2), "  ")
      : JSON.stringify(request.body);
  const dataLine = request.body === null ? "" : `  data: ${bodyValue},\n`;
  const headersValue = indentBlock(JSON.stringify(request.headers, null, 2), "  ");

  return `import axios from "axios";

const response = await axios({
  method: "${request.method.toLowerCase()}",
  url: ${JSON.stringify(request.url)},
  headers: ${headersValue},
${dataLine}});

console.log(response.data);`;
}

export function renderPythonSnippet(request: ParsedCurlRequest): string {
  const isJsonBody = request.jsonBody !== null;
  const payloadBlock =
    request.body === null
      ? ""
      : isJsonBody
        ? `payload = json.loads(${JSON.stringify(request.body)})\n`
        : `payload = ${JSON.stringify(request.body)}\n`;

  const bodyArgument =
    request.body === null ? "" : isJsonBody ? ", json=payload" : ", data=payload";
  const imports = isJsonBody ? "import json\nimport requests" : "import requests";

  // Python source conventionally indents with four spaces.
  return `${imports}

url = ${JSON.stringify(request.url)}
headers = ${JSON.stringify(request.headers, null, 4)}
${payloadBlock}response = requests.request(${JSON.stringify(request.method)}, url, headers=headers${bodyArgument})
print(response.text)`;
}

export function renderGoSnippet(request: ParsedCurlRequest): string {
  const headerLines = Object.entries(request.headers)
    .map(([name, value]) => `\treq.Header.Set(${JSON.stringify(name)}, ${JSON.stringify(value)})`)
    .join("\n");
  const bodyValue = request.body === null ? "" : request.body;

  return `package main

import (
\t"fmt"
\t"io"
\t"log"
\t"net/http"
\t"strings"
)

func main() {
\tpayload := ${JSON.stringify(bodyValue)}
\treq, err := http.NewRequest(${JSON.stringify(request.method)}, ${JSON.stringify(request.url)}, strings.NewReader(payload))
\tif err != nil {
\t\tlog.Fatalf("failed to create request: %v", err)
\t}

${headerLines.length > 0 ? `${headerLines}\n` : ""}\tclient := &http.Client{}
\tres, err := client.Do(req)
\tif err != nil {
\t\tlog.Fatalf("failed to send request: %v", err)
\t}
\tdefer res.Body.Close()

\tbody, err := io.ReadAll(res.Body)
\tif err != nil {
\t\tlog.Fatalf("failed to read response body: %v", err)
\t}

\tfmt.Println(string(body))
}`;
}

// Rust string escapes differ from JSON: unicode escapes use \u{...}, so JSON.stringify
// output is not valid Rust for control characters outside the named escapes.
function toRustStringLiteral(value: string): string {
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t")
    .replace(/[\u0000-\u001f\u007f]/g, (character) => `\\u{${character.charCodeAt(0).toString(16)}}`);
  return `"${escaped}"`;
}

export function renderRustSnippet(request: ParsedCurlRequest): string {
  const headers = Object.entries(request.headers)
    .map(([name, value]) => `        .header(${toRustStringLiteral(name)}, ${toRustStringLiteral(value)})`)
    .join("\n");
  const bodyLine = request.body === null ? "" : `\n        .body(${toRustStringLiteral(request.body)})`;

  return `use reqwest::blocking::Client;
use reqwest::Method;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = Client::new();
    let response = client
        .request(Method::${request.method.toUpperCase()}, ${toRustStringLiteral(request.url)})
${headers}${bodyLine}
        .send()?;

    println!("{}", response.text()?);
    Ok(())
}`;
}

export function convertCurlToSnippets(input: string): ConversionResult {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return {
      request: null,
      snippets: [],
      error: "Enter a cURL command to convert.",
      warnings: []
    };
  }

  if (trimmed.length > MAX_INPUT_LENGTH) {
    return {
      request: null,
      snippets: [],
      error: `Input is too long (${trimmed.length.toLocaleString()} characters). Maximum is ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
      warnings: []
    };
  }

  const warnings = detectUnsupportedFlags(trimmed);

  const parsedRequest = parseCurlCommand(trimmed);
  if (parsedRequest === null) {
    const firstWord = trimmed.split(/\s+/)[0];
    if (firstWord !== "curl") {
      return {
        request: null,
        snippets: [],
        error: `Expected a cURL command starting with "curl", but found "${firstWord}".`,
        warnings
      };
    }
    return {
      request: null,
      snippets: [],
      error: "Could not parse the cURL command. Make sure the syntax is correct.",
      warnings
    };
  }

  if (parsedRequest.url.length === 0) {
    return {
      request: parsedRequest,
      snippets: [],
      error: "The cURL command is missing a URL. Add a URL after the cURL command (e.g., curl https://api.example.com).",
      warnings
    };
  }

  if (!VALID_METHODS.has(parsedRequest.method)) {
    return {
      request: parsedRequest,
      snippets: [],
      error: `"${parsedRequest.method}" is not a recognized HTTP method. Use GET, POST, PUT, DELETE, PATCH, HEAD, or OPTIONS.`,
      warnings
    };
  }

  return {
    request: parsedRequest,
    error: null,
    warnings,
    snippets: [
      {
        id: "node-axios",
        title: "Node.js (Axios)",
        language: "node",
        code: renderNodeSnippet(parsedRequest)
      },
      {
        id: "python-requests",
        title: "Python (Requests)",
        language: "python",
        code: renderPythonSnippet(parsedRequest)
      },
      {
        id: "go-net-http",
        title: "Golang (net/http)",
        language: "go",
        code: renderGoSnippet(parsedRequest)
      },
      {
        id: "rust-reqwest",
        title: "Rust (reqwest)",
        language: "rust",
        code: renderRustSnippet(parsedRequest)
      }
    ]
  };
}
