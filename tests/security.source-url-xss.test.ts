import { describe, expect, it } from "vitest";
import { isSafeHttpUrl, opportunitySchema } from "@/lib/validators/opportunity";

const baseInput = {
  title: "Security Audit Intern",
  organization: "Acme Sec",
  category: "INTERNSHIP",
  requiredDocuments: [],
};

describe("security.source-url-xss", () => {
  it("rejects non-http(s) URL schemes in opportunitySchema", () => {
    for (const dangerous of [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
    ]) {
      expect(isSafeHttpUrl(dangerous)).toBe(false);
      const parsed = opportunitySchema.safeParse({
        ...baseInput,
        sourceUrl: dangerous,
      });
      expect(parsed.success).toBe(false);
    }
  });

  it("allows http://, https://, empty string, and null", () => {
    expect(isSafeHttpUrl("https://example.com/apply")).toBe(true);
    expect(isSafeHttpUrl("http://localhost:3000/apply")).toBe(true);

    expect(
      opportunitySchema.safeParse({
        ...baseInput,
        sourceUrl: "https://example.com/apply",
      }).success,
    ).toBe(true);

    const emptyParsed = opportunitySchema.safeParse({
      ...baseInput,
      sourceUrl: "",
    });
    expect(emptyParsed.success).toBe(true);
    if (emptyParsed.success) {
      expect(emptyParsed.data.sourceUrl).toBeNull();
    }
  });
});
