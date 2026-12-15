import { describe, expect, it } from "vitest";

import { extractText, MAX_EXTRACTED_CHARS } from "@/lib/ai/extract-text";

describe("extractText", () => {
  it("keeps headings and body text", () => {
    const result = extractText(
      "<html><body><h1>Frontend Intern</h1><p>Apply by 20 Dec 2026.</p></body></html>",
    );
    expect(result.text).toContain("Frontend Intern");
    expect(result.text).toContain("Apply by 20 Dec 2026.");
    expect(result.truncated).toBe(false);
  });

  it("removes scripts, styles, navigation, and footers", () => {
    const html = `
      <html>
        <head><style>body { color: red; }</style></head>
        <body>
          <nav>Home About Login</nav>
          <header>Site header</header>
          <main>
            <h2>Hackathon</h2>
            <p>Build something useful.</p>
            <script>alert("x")</script>
          </main>
          <aside>Related links</aside>
          <footer>Copyright 2026</footer>
        </body>
      </html>`;
    const result = extractText(html);
    expect(result.text).toContain("Hackathon");
    expect(result.text).toContain("Build something useful.");
    expect(result.text).not.toContain("alert");
    expect(result.text).not.toContain("color: red");
    expect(result.text).not.toContain("Home About Login");
    expect(result.text).not.toContain("Site header");
    expect(result.text).not.toContain("Related links");
    expect(result.text).not.toContain("Copyright 2026");
  });

  it("removes HTML comments", () => {
    const result = extractText("<p>Visible</p><!-- hidden comment --><p>Also visible</p>");
    expect(result.text).toContain("Visible");
    expect(result.text).toContain("Also visible");
    expect(result.text).not.toContain("hidden comment");
  });

  it("decodes common entities and numeric entities", () => {
    const result = extractText("<p>Stipend &amp; prize &#8377;50,000 &mdash; apply &quot;today&quot;</p>");
    expect(result.text).toContain('Stipend & prize ₹50,000 — apply "today"');
  });

  it("turns list items and blocks into lines", () => {
    const result = extractText("<ul><li>Resume</li><li>Transcript</li></ul><p>End</p>");
    expect(result.text).toContain("- Resume");
    expect(result.text).toContain("- Transcript");
    expect(result.text).toContain("End");
  });

  it("collapses extra whitespace and blank lines", () => {
    const result = extractText("<p>  A   lot\t\tof   space  </p>\n\n\n\n<p>Next</p>");
    expect(result.text).toBe("A lot of space\n\nNext");
  });

  it("caps the text at 12,000 characters and sets truncated", () => {
    const html = `<p>${"a".repeat(MAX_EXTRACTED_CHARS + 500)}</p>`;
    const result = extractText(html);
    expect(result.truncated).toBe(true);
    expect(result.text.length).toBeLessThanOrEqual(MAX_EXTRACTED_CHARS);
  });

  it("keeps plain text content without stripping angle brackets as tags", () => {
    const result = extractText("Deadline: 20 Dec 2026\n\nEligibility: 2nd year or above", "text/plain");
    expect(result.text).toContain("Deadline: 20 Dec 2026");
    expect(result.text).toContain("Eligibility: 2nd year or above");
    expect(result.truncated).toBe(false);
  });

  it("caps plain text too", () => {
    const result = extractText("b".repeat(MAX_EXTRACTED_CHARS + 10), "text/plain");
    expect(result.truncated).toBe(true);
    expect(result.text.length).toBe(MAX_EXTRACTED_CHARS);
  });
});
