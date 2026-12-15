import { describe, expect, it, vi } from "vitest";

import {
  fetchPage,
  isBlockedAddress,
  MAX_BODY_BYTES,
  type FetchPageOptions,
  type LookupAddress,
} from "@/lib/ai/fetch-page";

const PUBLIC_ADDRESS: LookupAddress[] = [{ address: "93.184.216.34", family: 4 }];

function lookupPublic() {
  return vi.fn(async () => PUBLIC_ADDRESS);
}

function okPage(body: string, contentType = "text/html; charset=utf-8") {
  return new Response(body, { status: 200, headers: { "content-type": contentType } });
}

function robotsMissing() {
  return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
}

describe("isBlockedAddress", () => {
  it("blocks private, loopback, link-local, and reserved addresses", () => {
    for (const address of [
      "127.0.0.1",
      "10.0.0.5",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.1",
      "169.254.169.254",
      "0.0.0.0",
      "100.64.0.1",
      "224.0.0.1",
      "::1",
      "::",
      "fc00::1",
      "fd12:3456::1",
      "fe80::1",
      "::ffff:127.0.0.1",
    ]) {
      expect(isBlockedAddress(address), address).toBe(true);
    }
  });

  it("allows public addresses", () => {
    for (const address of ["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:2800:220:1:248:1893:25c8:1946"]) {
      expect(isBlockedAddress(address), address).toBe(false);
    }
  });
});

describe("fetchPage", () => {
  it("rejects a URL that is not http or https", async () => {
    const fetchImpl = vi.fn();
    const result = await fetchPage("ftp://example.com/page", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    });
    expect(result).toMatchObject({ ok: false, reason: "invalid-url" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects a URL with a user name or password", async () => {
    const result = await fetchPage("https://user:pass@example.com/page", {
      lookupImpl: lookupPublic(),
    });
    expect(result).toMatchObject({ ok: false, reason: "invalid-url" });
  });

  it("blocks a host that resolves to a private address", async () => {
    for (const address of ["127.0.0.1", "10.0.0.5", "169.254.169.254", "::1", "fd00::1"]) {
      const fetchImpl = vi.fn();
      const result = await fetchPage("https://example.com/page", {
        fetchImpl: fetchImpl as unknown as typeof fetch,
        lookupImpl: async () => [{ address, family: address.includes(":") ? 6 : 4 }],
      });
      expect(result, address).toMatchObject({ ok: false, reason: "blocked-address" });
      expect(fetchImpl).not.toHaveBeenCalled();
    }
  });

  it("blocks when one resolved address is private", async () => {
    const fetchImpl = vi.fn();
    const result = await fetchPage("https://example.com/page", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: async () => [
        { address: "93.184.216.34", family: 4 },
        { address: "127.0.0.1", family: 4 },
      ],
    });
    expect(result).toMatchObject({ ok: false, reason: "blocked-address" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns text and content type on success", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/robots.txt")) return robotsMissing();
      return okPage("<html><body><h1>Summer Internship</h1></body></html>");
    });
    const result = await fetchPage("https://example.com/internship", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    });
    expect(result).toEqual({
      ok: true,
      text: "<html><body><h1>Summer Internship</h1></body></html>",
      contentType: "text/html",
      finalUrl: "https://example.com/internship",
    });
  });

  it("accepts a plain text page", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/robots.txt")) return robotsMissing();
      return okPage("Deadline: 20 Dec 2026", "text/plain");
    });
    const result = await fetchPage("https://example.com/notice.txt", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    });
    expect(result).toMatchObject({ ok: true, contentType: "text/plain", text: "Deadline: 20 Dec 2026" });
  });

  it("rejects a non-HTML content type", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/robots.txt")) return robotsMissing();
      return new Response("%PDF-1.7", {
        status: 200,
        headers: { "content-type": "application/pdf" },
      });
    });
    const result = await fetchPage("https://example.com/file.pdf", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    });
    expect(result).toMatchObject({ ok: false, reason: "unsupported-content-type" });
  });

  it("rejects a body larger than the cap", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/robots.txt")) return robotsMissing();
      return okPage("x".repeat(200));
    });
    const result = await fetchPage("https://example.com/big", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
      maxBytes: 100,
    });
    expect(result).toMatchObject({ ok: false, reason: "too-large" });
  });

  it("uses a 2 MB default body cap", () => {
    expect(MAX_BODY_BYTES).toBe(2 * 1024 * 1024);
  });

  it("returns a timeout result when the fetch is aborted", async () => {
    const fetchImpl = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const error = new Error("aborted");
            error.name = "AbortError";
            reject(error);
          });
        }),
    );
    const result = await fetchPage("https://example.com/slow", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
      timeoutMs: 10,
    });
    expect(result).toMatchObject({ ok: false, reason: "timeout" });
  });

  it("returns a network-error result when fetch throws", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("network down");
    });
    const result = await fetchPage("https://example.com/page", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    });
    expect(result).toMatchObject({ ok: false, reason: "network-error" });
  });

  it("returns an http-error result for a failed status", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/robots.txt")) return robotsMissing();
      return new Response("Not found", { status: 404, headers: { "content-type": "text/html" } });
    });
    const result = await fetchPage("https://example.com/missing", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    });
    expect(result).toMatchObject({ ok: false, reason: "http-error" });
  });

  it("follows a safe redirect to the final URL", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/robots.txt")) return robotsMissing();
      if (url === "https://example.com/start") {
        return new Response(null, { status: 302, headers: { location: "https://example.com/final" } });
      }
      return okPage("<p>Final page</p>");
    });
    const result = await fetchPage("https://example.com/start", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    });
    expect(result).toMatchObject({ ok: true, finalUrl: "https://example.com/final" });
  });

  it("blocks a redirect to a private address", async () => {
    const lookupImpl = vi.fn(async (host: string) =>
      host === "internal.example" ? [{ address: "10.0.0.5", family: 4 }] : PUBLIC_ADDRESS,
    );
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/robots.txt")) return robotsMissing();
      return new Response(null, {
        status: 302,
        headers: { location: "http://internal.example/admin" },
      });
    });
    const result = await fetchPage("https://example.com/start", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl,
    });
    expect(result).toMatchObject({ ok: false, reason: "blocked-address" });
  });

  it("stops after too many redirects", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/robots.txt") return robotsMissing();
      return new Response(null, {
        status: 302,
        headers: { location: `/hop${Number(url.pathname.replace("/hop", "")) + 1}` },
      });
    });
    const result = await fetchPage("https://example.com/hop0", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
      maxRedirects: 2,
    });
    expect(result).toMatchObject({ ok: false, reason: "too-many-redirects" });
  });

  it("blocks a page disallowed by robots.txt", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/robots.txt")) {
        return okPage("User-agent: *\nDisallow: /private", "text/plain");
      }
      return okPage("<p>secret</p>");
    });
    const result = await fetchPage("https://example.com/private/page", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    });
    expect(result).toMatchObject({ ok: false, reason: "robots-disallowed" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("allows a page when robots.txt has a missing file", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/robots.txt")) return robotsMissing();
      return okPage("<p>Open page</p>");
    });
    const result = await fetchPage("https://example.com/open", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    });
    expect(result).toMatchObject({ ok: true });
  });

  it("sends a user agent and an accept header", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("/robots.txt")) return robotsMissing();
      expect((init?.headers as Record<string, string>)["user-agent"]).toContain("OpportunityOS");
      expect((init?.headers as Record<string, string>).accept).toContain("text/html");
      return okPage("<p>ok</p>");
    });
    const options: FetchPageOptions = {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      lookupImpl: lookupPublic(),
    };
    const result = await fetchPage("https://example.com/headers", options);
    expect(result).toMatchObject({ ok: true });
  });
});
