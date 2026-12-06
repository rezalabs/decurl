import { describe, it, expect } from "vitest";
import { highlightCode } from "./syntax-highlight";

describe("highlightCode", () => {
  it("does not treat // inside a URL string as a comment", () => {
    const html = highlightCode('  url: "https://api.example.com/users",', "node");
    expect(html).not.toContain("hl-comment");
    expect(html).toContain('class="hl-string">"https://api.example.com/users"');
  });

  it("highlights a real // comment", () => {
    const html = highlightCode("const x = 1; // note", "node");
    expect(html).toContain('<span class="hl-comment">// note</span>');
  });

  it("does not treat # inside a Python string as a comment", () => {
    const html = highlightCode('url = "https://example.com/#frag"', "python");
    expect(html).not.toContain("hl-comment");
  });

  it("highlights a real # comment in Python", () => {
    const html = highlightCode("# comment", "python");
    expect(html).toContain('<span class="hl-comment"># comment</span>');
  });

  it("escapes HTML markup in the source", () => {
    const html = highlightCode("<script>alert(1)</script>", "node");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });
});
