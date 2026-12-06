import { describe, it, expect } from "vitest";
import {
  normalizeCurlCommand,
  tokenizeCurlCommand,
  takeInlineValue,
  parseHeader,
  parseJsonBody,
  parseCurlCommand,
  detectUnsupportedFlags,
  renderNodeSnippet,
  renderPythonSnippet,
  renderGoSnippet,
  renderRustSnippet,
  convertCurlToSnippets,
} from "./curl-converter";
import type { ParsedCurlRequest } from "./curl-converter";

// ---------------------------------------------------------------------------
// Factory for ParsedCurlRequest with sensible defaults
// ---------------------------------------------------------------------------

function makeRequest(overrides: Partial<ParsedCurlRequest> = {}): ParsedCurlRequest {
  return {
    method: "GET",
    url: "https://example.com/api",
    headers: {},
    body: null,
    jsonBody: null,
    ...overrides,
  };
}

// ===========================================================================
// normalizeCurlCommand
// ===========================================================================

describe("normalizeCurlCommand", () => {
  it("trims leading and trailing whitespace", () => {
    expect(normalizeCurlCommand("  curl example.com  ")).toBe("curl example.com");
  });

  it("replaces line continuations (backslash + newline) with a space", () => {
    expect(normalizeCurlCommand("curl \\\n  example.com")).toBe("curl    example.com");
  });

  it("replaces line continuations with carriage return (backslash + CR + LF) with a space", () => {
    expect(normalizeCurlCommand("curl \\\r\n  example.com")).toBe("curl    example.com");
  });

  it("replaces standalone newlines with spaces", () => {
    expect(normalizeCurlCommand("curl\nexample.com")).toBe("curl example.com");
  });

  it("replaces standalone carriage-return newlines with spaces", () => {
    expect(normalizeCurlCommand("curl\r\nexample.com")).toBe("curl example.com");
  });

  it("returns the same string when there are no newlines or backslash-newlines", () => {
    expect(normalizeCurlCommand("curl https://example.com")).toBe("curl https://example.com");
  });
});

// ===========================================================================
// tokenizeCurlCommand
// ===========================================================================

describe("tokenizeCurlCommand", () => {
  describe("basic tokenization", () => {
    it("splits on whitespace", () => {
      expect(tokenizeCurlCommand("curl example.com")).toEqual(["curl", "example.com"]);
    });

    it("handles multiple consecutive spaces", () => {
      expect(tokenizeCurlCommand("curl    example.com")).toEqual(["curl", "example.com"]);
    });

    it("handles tab characters as whitespace", () => {
      expect(tokenizeCurlCommand("curl\texample.com")).toEqual(["curl", "example.com"]);
    });
  });

  describe("single-quoted arguments", () => {
    it("preserves content inside single quotes as one token", () => {
      expect(tokenizeCurlCommand("curl 'hello world'")).toEqual(["curl", "hello world"]);
    });

    it("preserves nested double quotes inside single quotes", () => {
      expect(tokenizeCurlCommand(`curl '{"key":"value"}'`)).toEqual(["curl", '{"key":"value"}']);
    });

    it("skips empty single quotes (no token produced)", () => {
      expect(tokenizeCurlCommand("curl ''")).toEqual(["curl"]);
    });

    it("tokenizes text after closing single quote", () => {
      expect(tokenizeCurlCommand("curl 'hello' world")).toEqual(["curl", "hello", "world"]);
    });
  });

  describe("double-quoted arguments", () => {
    it("preserves content inside double quotes as one token", () => {
      expect(tokenizeCurlCommand('curl "hello world"')).toEqual(["curl", "hello world"]);
    });

    it("preserves nested single quotes inside double quotes", () => {
      expect(tokenizeCurlCommand(`curl "it's fine"`)).toEqual(["curl", "it's fine"]);
    });

    it("skips empty double quotes (no token produced)", () => {
      expect(tokenizeCurlCommand('curl ""')).toEqual(["curl"]);
    });
  });

  describe("escape sequences", () => {
    it("honors backslash-escaped double-quote inside double quotes", () => {
      const result = tokenizeCurlCommand('curl "hello \\"world\\""');
      expect(result).toEqual(["curl", 'hello "world"']);
    });

    it("honors escaped backslash inside double quotes", () => {
      const result = tokenizeCurlCommand('curl "path\\\\to\\\\file"');
      expect(result).toEqual(["curl", "path\\to\\file"]);
    });

    it("treats backslashes literally inside single quotes", () => {
      const result = tokenizeCurlCommand("curl 'hello \\'world\\''");
      expect(result).toEqual(["curl", "hello \\world'"]);
    });

    it("handles escaped whitespace outside quotes", () => {
      const result = tokenizeCurlCommand("curl hello\\ world");
      expect(result).toEqual(["curl", "hello world"]);
    });

    it("adds a trailing backslash when the command ends with an unmatched escape", () => {
      const result = tokenizeCurlCommand("curl hello\\");
      expect(result).toEqual(["curl", "hello\\"]);
    });

    it("treats backslash as literal when followed by nothing outside quotes", () => {
      const result = tokenizeCurlCommand("curl hello\\ ");
      expect(result).toEqual(["curl", "hello "]);
    });
  });

  describe("edge cases", () => {
    it("returns an empty array for empty input", () => {
      expect(tokenizeCurlCommand("")).toEqual([]);
    });

    it("returns an empty array for whitespace-only input", () => {
      expect(tokenizeCurlCommand("   ")).toEqual([]);
    });

    it("handles unclosed double quote gracefully", () => {
      const result = tokenizeCurlCommand('curl "hello world');
      expect(result).toEqual(["curl", "hello world"]);
    });

    it("handles unclosed single quote gracefully", () => {
      const result = tokenizeCurlCommand("curl 'hello world");
      expect(result).toEqual(["curl", "hello world"]);
    });
  });

  describe("complex token streams", () => {
    it("handles a URL without protocol by leaving the token intact", () => {
      expect(tokenizeCurlCommand("curl example.com")).toEqual(["curl", "example.com"]);
    });

    it("handles tokens that look like flags", () => {
      expect(tokenizeCurlCommand("curl -XPOST https://example.com")).toEqual(["curl", "-XPOST", "https://example.com"]);
    });
  });
});

// ===========================================================================
// takeInlineValue
// ===========================================================================

describe("takeInlineValue", () => {
  it("extracts value after long flag with equals sign", () => {
    expect(takeInlineValue("--request=POST", "-X", "--request")).toBe("POST");
  });

  it("extracts value after short flag (no equals)", () => {
    expect(takeInlineValue("-XPOST", "-X", "--request")).toBe("POST");
  });

  it("returns null when token does not start with either flag", () => {
    expect(takeInlineValue("example.com", "-X", "--request")).toBeNull();
  });

  it("returns null when the token is exactly the short flag with no appended value", () => {
    expect(takeInlineValue("-X", "-X", "--request")).toBeNull();
  });

  it("returns an empty string when long flag equals nothing", () => {
    expect(takeInlineValue("--request=", "-X", "--request")).toBe("");
  });

  it("returns null when token starts with longer prefix but not the exact flag", () => {
    // "--request-inline" should not match "--request"
    expect(takeInlineValue("--request-inline=foo", "-X", "--request")).toBeNull();
  });

  it("works with header flags", () => {
    expect(takeInlineValue('--header="Content-Type: application/json"', "-H", "--header")).toBe(
      '"Content-Type: application/json"',
    );
  });
});

// ===========================================================================
// parseHeader
// ===========================================================================

describe("parseHeader", () => {
  it("parses a simple header name: value pair", () => {
    const headers: Record<string, string> = {};
    parseHeader("Content-Type: application/json", headers);
    expect(headers).toEqual({ "Content-Type": "application/json" });
  });

  it("trims whitespace around header name and value", () => {
    const headers: Record<string, string> = {};
    parseHeader("  Content-Type  :  application/json  ", headers);
    expect(headers).toEqual({ "Content-Type": "application/json" });
  });

  it("adds a header to existing headers without overwriting", () => {
    const headers: Record<string, string> = { Accept: "text/html" };
    parseHeader("Content-Type: application/json", headers);
    expect(headers).toEqual({
      Accept: "text/html",
      "Content-Type": "application/json",
    });
  });

  it("overwrites an existing header with the same name", () => {
    const headers: Record<string, string> = { "Content-Type": "text/plain" };
    parseHeader("Content-Type: application/json", headers);
    expect(headers).toEqual({ "Content-Type": "application/json" });
  });

  it("ignores a header value with no colon separator", () => {
    const headers: Record<string, string> = {};
    parseHeader("malformed-header", headers);
    expect(headers).toEqual({});
  });

  it("ignores an empty header name (colon at position 0)", () => {
    const headers: Record<string, string> = {};
    parseHeader(": value", headers);
    expect(headers).toEqual({});
  });

  it("ignores a value consisting only of whitespace before the colon", () => {
    const headers: Record<string, string> = {};
    parseHeader("   : value", headers);
    expect(headers).toEqual({});
  });

  it("handles header value containing colons", () => {
    const headers: Record<string, string> = {};
    parseHeader("Location: https://example.com:8080/path", headers);
    expect(headers).toEqual({ Location: "https://example.com:8080/path" });
  });

  it("sets header value to empty string when there is nothing after the colon", () => {
    const headers: Record<string, string> = {};
    parseHeader("Empty-Header:", headers);
    expect(headers).toEqual({ "Empty-Header": "" });
  });
});

// ===========================================================================
// parseJsonBody
// ===========================================================================

describe("parseJsonBody", () => {
  describe("valid JSON objects", () => {
    it("parses a simple JSON object", () => {
      expect(parseJsonBody('{"name":"test"}')).toEqual({ name: "test" });
    });

    it("parses a nested JSON object", () => {
      expect(parseJsonBody('{"user":{"name":"alice","age":30}}')).toEqual({
        user: { name: "alice", age: 30 },
      });
    });

    it("parses a JSON array", () => {
      expect(parseJsonBody("[1,2,3]")).toEqual([1, 2, 3]);
    });

    it("parses a JSON object with whitespace padding", () => {
      expect(parseJsonBody('  {"key": "value"}  ')).toEqual({ key: "value" });
    });

    it("parses a JSON array with whitespace padding", () => {
      expect(parseJsonBody("  [1, 2, 3]  ")).toEqual([1, 2, 3]);
    });

    it("parses JSON boolean literals", () => {
      expect(parseJsonBody('{"active":true}')).toEqual({ active: true });
    });

    it("parses JSON null values", () => {
      expect(parseJsonBody('{"data":null}')).toEqual({ data: null });
    });

    it("parses JSON numbers", () => {
      expect(parseJsonBody('{"count":42,"price":19.99}')).toEqual({ count: 42, price: 19.99 });
    });

    it("parses an empty JSON object", () => {
      expect(parseJsonBody("{}")).toEqual({});
    });

    it("parses an empty JSON array", () => {
      expect(parseJsonBody("[]")).toEqual([]);
    });
  });

  describe("non-JSON or invalid JSON inputs", () => {
    it("returns null for a plain string body", () => {
      expect(parseJsonBody("name=alice&age=30")).toBeNull();
    });

    it("returns null for null input", () => {
      expect(parseJsonBody(null)).toBeNull();
    });

    it("returns null for invalid JSON syntax (unclosed brace)", () => {
      expect(parseJsonBody('{"name":"test"')).toBeNull();
    });

    it("returns null for invalid JSON syntax (trailing comma)", () => {
      expect(parseJsonBody('{"name":"test",}')).toBeNull();
    });

    it("returns null when body looks like JSON but is not valid", () => {
      expect(parseJsonBody("{not valid json}")).toBeNull();
    });

    it("returns null for a single curly brace", () => {
      expect(parseJsonBody("{")).toBeNull();
    });

    it("returns null for a single bracket", () => {
      expect(parseJsonBody("[")).toBeNull();
    });

    it("returns null when opening and closing delimiters do not match", () => {
      expect(parseJsonBody('{"key":"value"]')).toBeNull();
    });
  });
});

// ===========================================================================
// parseCurlCommand
// ===========================================================================

describe("parseCurlCommand", () => {
  describe("rejection of non-curl input", () => {
    it("returns null for an empty string", () => {
      expect(parseCurlCommand("")).toBeNull();
    });

    it("returns null for whitespace", () => {
      expect(parseCurlCommand("   ")).toBeNull();
    });

    it("returns null when the command does not start with curl", () => {
      expect(parseCurlCommand("wget example.com")).toBeNull();
    });
  });

  describe("basic GET request", () => {
    it("parses a simple curl command with a URL", () => {
      const result = parseCurlCommand("curl https://example.com");
      expect(result).toEqual({
        method: "GET",
        url: "https://example.com",
        headers: {},
        body: null,
        jsonBody: null,
      });
    });

    it("uses GET as the default method", () => {
      const result = parseCurlCommand("curl https://example.com");
      expect(result!.method).toBe("GET");
    });
  });

  describe("URL detection", () => {
    it("extracts an HTTP URL", () => {
      expect(parseCurlCommand("curl http://example.com")!.url).toBe("http://example.com");
    });

    it("extracts an HTTPS URL", () => {
      expect(parseCurlCommand("curl https://example.com")!.url).toBe("https://example.com");
    });

    it("extracts the URL via --url flag", () => {
      expect(parseCurlCommand("curl --url https://example.com")!.url).toBe("https://example.com");
    });

    it("extracts the URL via --url= inline syntax", () => {
      expect(parseCurlCommand("curl --url=https://example.com")!.url).toBe("https://example.com");
    });
  });

  describe("HTTP method", () => {
    it("parses -X POST", () => {
      expect(parseCurlCommand("curl -X POST https://example.com")!.method).toBe("POST");
    });

    it("parses --request DELETE", () => {
      expect(parseCurlCommand("curl --request DELETE https://example.com")!.method).toBe("DELETE");
    });

    it("parses inline method: -XPOST", () => {
      expect(parseCurlCommand("curl -XPOST https://example.com")!.method).toBe("POST");
    });

    it("parses inline method: --request=PUT", () => {
      expect(parseCurlCommand("curl --request=PUT https://example.com")!.method).toBe("PUT");
    });

    it("uppercases the method", () => {
      expect(parseCurlCommand("curl -X post https://example.com")!.method).toBe("POST");
    });

    it("uses HEAD method for -I flag", () => {
      expect(parseCurlCommand("curl -I https://example.com")!.method).toBe("HEAD");
    });

    it("uses HEAD method for --head flag", () => {
      expect(parseCurlCommand("curl --head https://example.com")!.method).toBe("HEAD");
    });
  });

  describe("headers", () => {
    it("parses a single header via -H", () => {
      const result = parseCurlCommand(
        'curl -H "Content-Type: application/json" https://example.com',
      );
      expect(result!.headers).toEqual({ "Content-Type": "application/json" });
    });

    it("parses multiple headers", () => {
      const result = parseCurlCommand(
        'curl -H "Accept: text/html" -H "Content-Type: application/json" https://example.com',
      );
      expect(result!.headers).toEqual({
        Accept: "text/html",
        "Content-Type": "application/json",
      });
    });

    it("parses inline headers: -H'Content-Type: application/json'", () => {
      const result = parseCurlCommand(
        "curl -H'Content-Type: application/json' https://example.com",
      );
      expect(result!.headers).toEqual({ "Content-Type": "application/json" });
    });

    it("parses inline headers with --header=", () => {
      const result = parseCurlCommand(
        'curl --header="Content-Type: application/json" https://example.com',
      );
      expect(result!.headers).toEqual({ "Content-Type": "application/json" });
    });

    it("parses --header flag with space-separated value", () => {
      const result = parseCurlCommand(
        'curl --header "Content-Type: application/json" https://example.com',
      );
      expect(result!.headers).toEqual({ "Content-Type": "application/json" });
    });

    it("uses the last value when the same header is specified twice", () => {
      const result = parseCurlCommand(
        'curl -H "Content-Type: text/plain" -H "Content-Type: application/json" https://example.com',
      );
      expect(result!.headers["Content-Type"]).toBe("application/json");
    });
  });

  describe("body data", () => {
    it("parses body via -d", () => {
      const result = parseCurlCommand('curl -d "name=alice" https://example.com');
      expect(result!.body).toBe("name=alice");
    });

    it("parses body via --data", () => {
      const result = parseCurlCommand('curl --data "name=alice" https://example.com');
      expect(result!.body).toBe("name=alice");
    });

    it("parses body via --data-raw", () => {
      const result = parseCurlCommand('curl --data-raw "name=alice" https://example.com');
      expect(result!.body).toBe("name=alice");
    });

    it("parses body via --data-binary", () => {
      const result = parseCurlCommand('curl --data-binary "binarydata" https://example.com');
      expect(result!.body).toBe("binarydata");
    });

    it("parses body via --data-urlencode", () => {
      const result = parseCurlCommand('curl --data-urlencode "name=alice" https://example.com');
      expect(result!.body).toBe("name=alice");
    });

    it("concatenates multiple data flags with &", () => {
      const result = parseCurlCommand(
        'curl -d "name=alice" -d "age=30" https://example.com',
      );
      expect(result!.body).toBe("name=alice&age=30");
    });

    it("parses inline data via -d=value", () => {
      const result = parseCurlCommand("curl -d=name=alice https://example.com");
      expect(result!.body).toBe("name=alice");
    });

    it("automatically switches method to POST when body is present and no method specified", () => {
      const result = parseCurlCommand('curl -d "name=alice" https://example.com');
      expect(result!.method).toBe("POST");
    });

    it("does not override an explicit method when body is present", () => {
      const result = parseCurlCommand(
        'curl -X PUT -d "name=alice" https://example.com',
      );
      expect(result!.method).toBe("PUT");
    });

    it("parses JSON body into jsonBody", () => {
      const result = parseCurlCommand('curl -d \'{"name":"alice"}\' https://example.com');
      expect(result!.jsonBody).toEqual({ name: "alice" });
    });

    it("parses inline --data-raw=value for url-encoded body", () => {
      const result = parseCurlCommand(
        "curl --data-raw=name=alice https://example.com",
      );
      expect(result!.body).toBe("name=alice");
    });
  });

  describe("multi-line commands", () => {
    it("handles backslash line continuations", () => {
      const result = parseCurlCommand(
        'curl \\\n  -H "Accept: application/json" \\\n  https://example.com',
      );
      expect(result!.headers).toEqual({ Accept: "application/json" });
      expect(result!.url).toBe("https://example.com");
    });
  });

  describe("empty URL", () => {
    it("parses a curl command with no URL argument", () => {
      const result = parseCurlCommand("curl -X GET");
      expect(result).not.toBeNull();
      expect(result!.url).toBe("");
    });
  });

  describe("combined scenarios", () => {
    it("parses a complex POST with headers and JSON body", () => {
      const result = parseCurlCommand(
        'curl -X POST -H "Authorization: Bearer token123" -H "Content-Type: application/json" -d \'{"title":"hello"}\' https://api.example.com/posts',
      );
      expect(result).toEqual({
        method: "POST",
        url: "https://api.example.com/posts",
        headers: {
          Authorization: "Bearer token123",
          "Content-Type": "application/json",
        },
        body: '{"title":"hello"}',
        jsonBody: { title: "hello" },
      });
    });

    it("parses a GET with multiple headers and no body", () => {
      const result = parseCurlCommand(
        'curl -H "Accept: application/json" -H "X-API-Key: abc123" https://api.example.com/users',
      );
      expect(result!.method).toBe("GET");
      expect(result!.body).toBeNull();
      expect(result!.jsonBody).toBeNull();
      expect(result!.headers).toEqual({
        Accept: "application/json",
        "X-API-Key": "abc123",
      });
    });
  });
});

// ===========================================================================
// renderNodeSnippet
// ===========================================================================

describe("renderNodeSnippet", () => {
  it("generates a Node.js snippet for a GET request without body", () => {
    const code = renderNodeSnippet(makeRequest());
    expect(code).toContain('import axios from "axios"');
    expect(code).toContain('method: "get"');
    expect(code).toContain('url: "https://example.com/api"');
    expect(code).not.toContain("data:");
    expect(code).toContain("console.log(response.data)");
  });

  it("generates a Node.js snippet with a plain body", () => {
    const code = renderNodeSnippet(makeRequest({ method: "POST", body: "name=alice" }));
    expect(code).toContain('data: "name=alice"');
  });

  it("generates a Node.js snippet with formatted JSON body", () => {
    const code = renderNodeSnippet(
      makeRequest({ method: "POST", body: '{"name":"alice"}', jsonBody: { name: "alice" } }),
    );
    expect(code).toContain('"name": "alice"');
  });

  it("indents nested JSON to the depth of the property that holds it", () => {
    const code = renderNodeSnippet(
      makeRequest({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"name":"alice"}',
        jsonBody: { name: "alice" },
      }),
    );
    expect(code).toContain('  headers: {\n    "Content-Type": "application/json"\n  },');
    expect(code).toContain('  data: {\n    "name": "alice"\n  },');
  });
});

// ===========================================================================
// renderPythonSnippet
// ===========================================================================

describe("renderPythonSnippet", () => {
  it("generates a Python snippet for a GET request without body", () => {
    const code = renderPythonSnippet(makeRequest());
    expect(code).toContain("import requests");
    expect(code).toContain('url = "https://example.com/api"');
    expect(code).not.toContain("payload");
    expect(code).toContain("print(response.text)");
  });

  it("generates a Python snippet with a plain body", () => {
    const code = renderPythonSnippet(makeRequest({ method: "POST", body: "name=alice" }));
    expect(code).toContain('payload = "name=alice"');
    expect(code).toContain(", data=payload");
  });

  it("generates a Python snippet with JSON body using json=payload", () => {
    const code = renderPythonSnippet(
      makeRequest({ method: "POST", body: '{"name":"alice"}', jsonBody: { name: "alice" } }),
    );
    expect(code).toContain(', json=payload');
  });

  it("uses the correct HTTP method", () => {
    const code = renderPythonSnippet(makeRequest({ method: "DELETE" }));
    expect(code).toContain('"DELETE"');
  });

  it("indents the headers mapping with four spaces", () => {
    const code = renderPythonSnippet(makeRequest({ headers: { Accept: "text/html" } }));
    expect(code).toContain('headers = {\n    "Accept": "text/html"\n}');
  });
});

// ===========================================================================
// renderGoSnippet
// ===========================================================================

describe("renderGoSnippet", () => {
  it("generates a Go snippet for a GET request without body", () => {
    const code = renderGoSnippet(makeRequest());
    expect(code).toContain("package main");
    expect(code).toContain('import (');
    expect(code).toContain('"fmt"');
    expect(code).toContain('"io"');
    expect(code).toContain('"log"');
    expect(code).toContain('"net/http"');
    expect(code).toContain('"strings"');
    expect(code).toContain('payload := ""');
    expect(code).toContain("fmt.Println(string(body))");
    expect(code).toContain("log.Fatalf");
    expect(code).not.toContain("panic");
  });

  it("generates a Go snippet with headers", () => {
    const code = renderGoSnippet(
      makeRequest({ headers: { Authorization: "Bearer token" } }),
    );
    expect(code).toContain('req.Header.Set("Authorization", "Bearer token")');
  });

  it("generates a Go snippet with a body", () => {
    const code = renderGoSnippet(
      makeRequest({ method: "POST", body: '{"name":"alice"}' }),
    );
    expect(code).toContain('payload := "{\\"name\\":\\"alice\\"}"');
  });

  it("does not include empty header block when there are no headers", () => {
    const code = renderGoSnippet(makeRequest());
    expect(code).not.toContain("req.Header.Set");
  });
});

// ===========================================================================
// renderRustSnippet
// ===========================================================================

describe("renderRustSnippet", () => {
  it("generates a Rust snippet for a GET request without body", () => {
    const code = renderRustSnippet(makeRequest());
    expect(code).toContain("use reqwest::blocking::Client;");
    expect(code).toContain("use reqwest::Method;");
    expect(code).toContain("Method::GET");
    expect(code).toContain('let client = Client::new();');
    expect(code).toContain('Ok(())');
    expect(code).not.toContain(".body(");
  });

  it("generates a Rust snippet with headers", () => {
    const code = renderRustSnippet(
      makeRequest({ headers: { "Content-Type": "application/json" } }),
    );
    expect(code).toContain('.header("Content-Type", "application/json")');
  });

  it("generates a Rust snippet with a body", () => {
    const code = renderRustSnippet(
      makeRequest({ method: "POST", body: "name=alice" }),
    );
    expect(code).toContain('.body("name=alice")');
  });

  it("uppercases the method", () => {
    const code = renderRustSnippet(makeRequest({ method: "delete" }));
    expect(code).toContain("Method::DELETE");
  });
});

// ===========================================================================
// convertCurlToSnippets
// ===========================================================================

describe("convertCurlToSnippets", () => {
  describe("error cases", () => {
    it("returns an error for empty input", () => {
      const result = convertCurlToSnippets("");
      expect(result.error).toBe("Enter a cURL command to convert.");
      expect(result.request).toBeNull();
      expect(result.snippets).toEqual([]);
      expect(result.warnings).toEqual([]);
    });

    it("returns an error for non-curl input", () => {
      const result = convertCurlToSnippets("wget example.com");
      expect(result.error).toBe('Expected a cURL command starting with "curl", but found "wget".');
      expect(result.request).toBeNull();
      expect(result.snippets).toEqual([]);
    });

    it("returns an error when the parsed request has no URL", () => {
      const result = convertCurlToSnippets("curl -X GET");
      expect(result.error).toBe("The cURL command is missing a URL. Add a URL after the cURL command (e.g., curl https://api.example.com).");
      expect(result.request).not.toBeNull();
      expect(result.snippets).toEqual([]);
    });
  });

  describe("successful conversion", () => {
    it("returns snippets for all four languages", () => {
      const result = convertCurlToSnippets("curl https://example.com");
      expect(result.error).toBeNull();
      expect(result.snippets).toHaveLength(4);
    });

    it("includes Node.js snippet with correct metadata", () => {
      const result = convertCurlToSnippets("curl https://example.com");
      const nodeSnippet = result.snippets.find((s) => s.id === "node-axios");
      expect(nodeSnippet).toBeDefined();
      expect(nodeSnippet!.title).toBe("Node.js (Axios)");
      expect(nodeSnippet!.language).toBe("node");
      expect(nodeSnippet!.code).toContain("axios");
    });

    it("includes Python snippet with correct metadata", () => {
      const result = convertCurlToSnippets("curl https://example.com");
      const pySnippet = result.snippets.find((s) => s.id === "python-requests");
      expect(pySnippet).toBeDefined();
      expect(pySnippet!.title).toBe("Python (Requests)");
      expect(pySnippet!.language).toBe("python");
      expect(pySnippet!.code).toContain("import requests");
    });

    it("includes Go snippet with correct metadata", () => {
      const result = convertCurlToSnippets("curl https://example.com");
      const goSnippet = result.snippets.find((s) => s.id === "go-net-http");
      expect(goSnippet).toBeDefined();
      expect(goSnippet!.title).toBe("Golang (net/http)");
      expect(goSnippet!.language).toBe("go");
      expect(goSnippet!.code).toContain("package main");
    });

    it("includes Rust snippet with correct metadata", () => {
      const result = convertCurlToSnippets("curl https://example.com");
      const rustSnippet = result.snippets.find((s) => s.id === "rust-reqwest");
      expect(rustSnippet).toBeDefined();
      expect(rustSnippet!.title).toBe("Rust (reqwest)");
      expect(rustSnippet!.language).toBe("rust");
      expect(rustSnippet!.code).toContain("reqwest");
    });

    it("parses the request from the input", () => {
      const result = convertCurlToSnippets(
        'curl -X POST -H "Content-Type: application/json" -d \'{"k":"v"}\' https://example.com',
      );
      expect(result.request).toEqual({
        method: "POST",
        url: "https://example.com",
        headers: { "Content-Type": "application/json" },
        body: '{"k":"v"}',
        jsonBody: { k: "v" },
      });
    });

    it("returns warnings for unsupported flags", () => {
      const result = convertCurlToSnippets("curl -v -L https://example.com");
      expect(result.error).toBeNull();
      expect(result.warnings.length).toBeGreaterThanOrEqual(1);
      expect(result.warnings.some((w) => w.includes("-v"))).toBe(true);
      expect(result.warnings.some((w) => w.includes("-L"))).toBe(true);
    });

    it("auto-prepends https:// to URLs without a protocol", () => {
      const result = convertCurlToSnippets("curl example.com/api");
      expect(result.error).toBeNull();
      expect(result.request!.url).toBe("https://example.com/api");
    });

    it("returns an error for input exceeding maximum length", () => {
      const longInput = "curl https://example.com?" + "x".repeat(500_000);
      const result = convertCurlToSnippets(longInput);
      expect(result.error).not.toBeNull();
      expect(result.error).toContain("too long");
      expect(result.snippets).toEqual([]);
    });

    it("returns an error for invalid HTTP method", () => {
      const result = convertCurlToSnippets("curl -X FOO https://example.com");
      expect(result.error).not.toBeNull();
      expect(result.error).toContain("FOO");
      expect(result.snippets).toEqual([]);
    });
  });
});

// ===========================================================================
// detectUnsupportedFlags
// ===========================================================================

describe("detectUnsupportedFlags", () => {
  it("returns an empty array when there are no unsupported flags", () => {
    expect(detectUnsupportedFlags("curl -X POST -H 'A: B' -d '{}' https://example.com")).toEqual([]);
  });

  it("detects verbose flag", () => {
    const warnings = detectUnsupportedFlags("curl -v https://example.com");
    expect(warnings.length).toBe(1);
    expect(warnings[0]).toContain("-v");
  });

  it("detects insecure flag", () => {
    const warnings = detectUnsupportedFlags("curl -k https://example.com");
    expect(warnings.length).toBe(1);
    expect(warnings[0]).toContain("-k");
  });

  it("detects multiple unsupported flags without duplicates", () => {
    const warnings = detectUnsupportedFlags("curl -v -L -s https://example.com");
    expect(warnings.length).toBe(3);
  });

  it("detects long-form unsupported flags", () => {
    const warnings = detectUnsupportedFlags("curl --verbose --location https://example.com");
    expect(warnings.length).toBe(2);
  });

  it("handles empty input", () => {
    expect(detectUnsupportedFlags("")).toEqual([]);
  });

  it("handles non-curl input gracefully", () => {
    const warnings = detectUnsupportedFlags("wget --verbose example.com");
    expect(warnings.length).toBe(1);
  });
});

// ===========================================================================
// Regression tests for subtle defects
// ===========================================================================

describe("regression: subtle defects", () => {
  it("does not treat the value of an unsupported flag as the URL", () => {
    const result = parseCurlCommand('curl -A "Mozilla/5.0" -o output.json example.com/api');
    expect(result).not.toBeNull();
    expect(result!.url).toBe("https://example.com/api");
  });

  it("does not treat an unknown long flag as an inline URL", () => {
    const result = parseCurlCommand("curl --urlfoo");
    expect(result).not.toBeNull();
    expect(result!.url).toBe("");
  });

  it("keeps a header whose name collides with Object.prototype properties", () => {
    const result = parseCurlCommand('curl -H "__proto__: value" https://example.com');
    expect(result).not.toBeNull();
    expect(Object.prototype.hasOwnProperty.call(result!.headers, "__proto__")).toBe(true);
    expect(result!.headers["__proto__"]).toBe("value");
  });

  it("generates valid Python when the JSON body contains true, false, or null", () => {
    const body = '{"active":true,"deleted":false,"note":null}';
    const code = renderPythonSnippet(
      makeRequest({ method: "POST", body, jsonBody: { active: true, deleted: false, note: null } }),
    );
    expect(code).toContain("import json");
    expect(code).toContain(`payload = json.loads(${JSON.stringify(body)})`);
    expect(code).not.toContain("payload = {");
  });

  it("escapes control characters in Rust string literals with Rust syntax", () => {
    const code = renderRustSnippet(makeRequest({ method: "POST", body: "a\u000bb" }));
    expect(code).toContain('.body("a\\u{b}b")');
    expect(code).not.toContain("\\u000b");
  });

  it("preserves literal newlines inside quoted bodies when normalizing", () => {
    expect(normalizeCurlCommand("curl -d 'a\nb'")).toBe("curl -d 'a\nb'");
    expect(normalizeCurlCommand('curl -d "a\nb"')).toBe('curl -d "a\nb"');
  });

  it("does not treat a long flag as a short flag prefix in takeInlineValue", () => {
    expect(takeInlineValue("--urlfoo", "--url", "--url")).toBeNull();
  });
});
