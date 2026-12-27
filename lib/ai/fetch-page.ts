// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Safe, server-only page fetcher for the AI import pipeline.
// It blocks private network addresses, connects only to the resolved address
// that was checked (DNS pinning), respects robots.txt, limits time and size,
// and accepts only HTML or plain text. Every failure returns a typed result
// and never throws to the caller.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { Agent, buildConnector, fetch as undiciFetch } from "undici";
import { extractText } from "@/lib/ai/extract-text";
import { isSafeHttpUrl } from "@/lib/validators/opportunity";

export const FETCH_TIMEOUT_MS = 8000;
export const MAX_BODY_BYTES = 2 * 1024 * 1024;
export const MAX_REDIRECTS = 3;
export const MAX_ROBOTS_BYTES = 64 * 1024;

const ALLOWED_CONTENT_TYPES = ["text/html", "text/plain"];
const ROBOTS_TOKEN = "opportunityos";
const USER_AGENT =
  "OpportunityOS/1.0 (+https://github.com/panditbhavik15/AI-powered-Personal-Opportunity-Tracker)";

export type FetchFailureReason =
  | "invalid-url"
  | "blocked-address"
  | "robots-disallowed"
  | "timeout"
  | "network-error"
  | "too-many-redirects"
  | "http-error"
  | "unsupported-content-type"
  | "too-large";

export type FetchPageResult =
  | {
      ok: true;
      /** Clean text, capped at 12,000 characters. */
      text: string;
      contentType: string;
      finalUrl: string;
      truncated: boolean;
    }
  | {
      ok: false;
      reason: FetchFailureReason;
      message: string;
    };

export interface LookupAddress {
  address: string;
  family: number;
}

export interface FetchPageOptions {
  /** Override the global fetch (tests). */
  fetchImpl?: typeof fetch;
  /** Override DNS lookup (tests). */
  lookupImpl?: (hostname: string) => Promise<LookupAddress[]>;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
}

// --- Address checks -------------------------------------------------------

function ipv4ToNumber(address: string): number | null {
  const parts = address.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    value = value * 256 + n;
  }
  return value;
}

function isBlockedIpv4(address: string): boolean {
  const value = ipv4ToNumber(address);
  if (value === null) return false;
  const first = Math.floor(value / 256 ** 3);
  const second = Math.floor(value / 256 ** 2) % 256;
  if (first === 0) return true; // 0.0.0.0/8
  if (first === 10) return true; // private
  if (first === 127) return true; // loopback
  if (first === 169 && second === 254) return true; // link-local, cloud metadata
  if (first === 172 && second >= 16 && second <= 31) return true; // private
  if (first === 192 && second === 168) return true; // private
  if (first === 100 && second >= 64 && second <= 127) return true; // carrier NAT
  if (first >= 224) return true; // multicast and reserved
  return false;
}

function isBlockedIpv6(address: string): boolean {
  const lower = address.toLowerCase().split("%")[0];
  if (lower === "::" || lower === "::1") return true;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (mapped) return isBlockedIpv4(mapped[1]);
  if (/^f[cd][0-9a-f]{0,2}:/.test(lower)) return true; // unique local fc00::/7
  if (/^fe[89ab][0-9a-f]?:/.test(lower)) return true; // link-local fe80::/10
  if (/^ff[0-9a-f]{0,2}:/.test(lower)) return true; // multicast
  return false;
}

export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return isBlockedIpv4(address);
  if (family === 6) return isBlockedIpv6(address);
  return true;
}

async function resolveAddresses(
  hostname: string,
  options: FetchPageOptions,
): Promise<LookupAddress[]> {
  if (isIP(hostname)) {
    const family = isIP(hostname);
    return [{ address: hostname, family }];
  }
  if (options.lookupImpl) {
    return options.lookupImpl(hostname);
  }
  return lookup(hostname, { all: true, verbatim: true });
}

type ResolveResult =
  | { ok: true; addresses: LookupAddress[] }
  | { ok: false; result: FetchPageResult };

async function resolveCheckedAddresses(
  url: URL,
  options: FetchPageOptions,
): Promise<ResolveResult> {
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  let addresses: LookupAddress[];
  try {
    addresses = await resolveAddresses(hostname, options);
  } catch {
    return {
      ok: false,
      result: { ok: false, reason: "network-error", message: "Could not look up the host name." },
    };
  }
  if (addresses.length === 0) {
    return {
      ok: false,
      result: { ok: false, reason: "network-error", message: "The host name has no address." },
    };
  }
  if (addresses.some((entry) => isBlockedAddress(entry.address))) {
    return {
      ok: false,
      result: {
        ok: false,
        reason: "blocked-address",
        message: "This URL points to a private or reserved address.",
      },
    };
  }
  return { ok: true, addresses };
}

// --- DNS-pinned connection ------------------------------------------------

type Connector = ReturnType<typeof buildConnector>;

/**
 * Wraps an undici connector so the socket always connects to the already
 * checked IP address while TLS still verifies the original hostname.
 */
export function createPinnedConnector(
  entry: LookupAddress,
  baseConnector: Connector = buildConnector({}),
): Connector {
  return (options, callback) => {
    const originalHostname = options.hostname;
    return baseConnector(
      {
        ...options,
        hostname: entry.address,
        ...(options.protocol === "https:" && !options.servername
          ? { servername: originalHostname }
          : {}),
      },
      callback,
    );
  };
}

// --- robots.txt -----------------------------------------------------------

function robotsAllows(robotsText: string, path: string): boolean {
  let applies = false;
  let bestRule: { allow: boolean; length: number } | null = null;
  let inRules = false;

  for (const rawLine of robotsText.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (inRules) {
        applies = false;
        bestRule = null;
        inRules = false;
      }
      applies = value === "*" || value.toLowerCase() === ROBOTS_TOKEN;
      continue;
    }
    if (key === "allow" || key === "disallow") {
      inRules = true;
      if (!applies || value === "") continue;
      if (!path.startsWith(value)) continue;
      const candidate = { allow: key === "allow", length: value.length };
      if (
        !bestRule ||
        candidate.length > bestRule.length ||
        (candidate.length === bestRule.length && candidate.allow && !bestRule.allow)
      ) {
        bestRule = candidate;
      }
    }
  }

  return bestRule ? bestRule.allow : true;
}

function mediaTypeOf(contentType: string | null): string {
  return (contentType ?? "").split(";")[0].trim().toLowerCase();
}

async function readBodyCapped(
  response: Response,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; reason: "too-large" | "network-error" }> {
  if (!response.body) {
    return { ok: true, text: "" };
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: "too-large" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: "network-error" };
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, text: new TextDecoder("utf-8").decode(merged) };
}

// --- Fetch ----------------------------------------------------------------

async function safeFetch(
  url: URL,
  options: FetchPageOptions,
  maxBytes: number,
  accept: string,
): Promise<{ ok: true; response: Response } | { ok: false; result: FetchPageResult }> {
  const resolved = await resolveCheckedAddresses(url, options);
  if (!resolved.ok) {
    return { ok: false, result: resolved.result };
  }

  // Pin the connection to the first address that passed the checks. Every
  // redirect hop calls safeFetch again and resolves/checks its own host.
  const pinned = resolved.addresses[0];
  const signal = AbortSignal.timeout(options.timeoutMs ?? FETCH_TIMEOUT_MS);
  const headers = { "user-agent": USER_AGENT, accept };
  let dispatcher: Agent | null = null;

  try {
    let response: Response;
    if (options.fetchImpl) {
      response = await options.fetchImpl(url.toString(), {
        method: "GET",
        redirect: "manual",
        signal,
        headers,
      });
    } else {
      dispatcher = new Agent({
        connect: createPinnedConnector(pinned),
        connections: 1,
      });
      const pinnedDispatcher = dispatcher;
      const raw = await undiciFetch(url.toString(), {
        method: "GET",
        redirect: "manual",
        signal,
        headers,
        dispatcher: pinnedDispatcher,
      });
      response = raw as unknown as Response;
    }

    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel().catch(() => undefined);
      return {
        ok: true,
        response: new Response(null, { status: response.status, headers: response.headers }),
      };
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return {
        ok: false,
        result: {
          ok: false,
          reason: "http-error",
          message: `The page returned HTTP ${response.status}.`,
        },
      };
    }
    const body = await readBodyCapped(response, maxBytes);
    if (!body.ok) {
      return {
        ok: false,
        result: {
          ok: false,
          reason: body.reason,
          message:
            body.reason === "too-large"
              ? "The page is too large to read safely."
              : "Could not read the page.",
        },
      };
    }
    // Put the body back for the caller.
    return {
      ok: true,
      response: new Response(body.text, { status: response.status, headers: response.headers }),
    };
  } catch (error) {
    const aborted =
      (error as { name?: string } | null)?.name === "AbortError" ||
      (error as { name?: string } | null)?.name === "TimeoutError";
    return {
      ok: false,
      result: aborted
        ? { ok: false, reason: "timeout", message: "The page took too long to load." }
        : { ok: false, reason: "network-error", message: "Could not load the page." },
    };
  } finally {
    if (dispatcher) {
      await dispatcher.close().catch(() => dispatcher?.destroy().catch(() => undefined));
    }
  }
}

async function checkRobots(
  url: URL,
  options: FetchPageOptions,
): Promise<FetchPageResult | null> {
  const robotsUrl = new URL("/robots.txt", url.origin);
  let robotsText: string | null = null;
  try {
    const robotsResult = await safeFetch(robotsUrl, options, MAX_ROBOTS_BYTES, "text/plain");
    if (!robotsResult.ok) {
      // No robots file, or it failed: treat as allowed.
      return null;
    }
    const robots = robotsResult.response;
    if (robots.status >= 300 && robots.status < 400) return null;
    if (robots.status !== 200) return null;
    robotsText = await robots.text();
  } catch {
    return null;
  }
  if (!robotsAllows(robotsText, url.pathname || "/")) {
    return {
      ok: false,
      reason: "robots-disallowed",
      message: "The site robots.txt does not allow this page to be read.",
    };
  }
  return null;
}

export async function fetchPage(
  rawUrl: string,
  options: FetchPageOptions = {},
): Promise<FetchPageResult> {
  if (!isSafeHttpUrl(rawUrl)) {
    return { ok: false, reason: "invalid-url", message: "URL must use http:// or https://." };
  }

  let current: URL;
  try {
    current = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "invalid-url", message: "URL is not valid." };
  }
  if (current.username || current.password) {
    return {
      ok: false,
      reason: "invalid-url",
      message: "URL must not include a user name or password.",
    };
  }

  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS;
  const maxBytes = options.maxBytes ?? MAX_BODY_BYTES;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const robotsBlock = await checkRobots(current, options);
    if (robotsBlock) return robotsBlock;

    const fetched = await safeFetch(
      current,
      options,
      maxBytes,
      "text/html, text/plain;q=0.9",
    );
    if (!fetched.ok) return fetched.result;

    const { response } = fetched;
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => undefined);
      if (!location) {
        return { ok: false, reason: "http-error", message: "The page redirected without a location." };
      }
      if (hop === maxRedirects) {
        return { ok: false, reason: "too-many-redirects", message: "The page redirects too many times." };
      }
      let next: URL;
      try {
        next = new URL(location, current);
      } catch {
        return { ok: false, reason: "http-error", message: "The page redirected to an invalid URL." };
      }
      if (!isSafeHttpUrl(next.toString()) || next.username || next.password) {
        return { ok: false, reason: "invalid-url", message: "The page redirected to an unsafe URL." };
      }
      current = next;
      continue;
    }

    const contentType = mediaTypeOf(response.headers.get("content-type"));
    if (!ALLOWED_CONTENT_TYPES.includes(contentType)) {
      return {
        ok: false,
        reason: "unsupported-content-type",
        message: "Only HTML and plain text pages are supported.",
      };
    }

    const rawText = await response.text();
    const clean = extractText(rawText, contentType);
    return {
      ok: true,
      text: clean.text,
      contentType,
      finalUrl: current.toString(),
      truncated: clean.truncated,
    };
  }

  return { ok: false, reason: "too-many-redirects", message: "The page redirects too many times." };
}

/**
 * Fetches a URL and returns clean page text, capped at 12,000 characters.
 * Returns null on any failure (403/404, non-HTML content type, timeout, and
 * so on) so the UI can fall back to manual entry.
 */
export async function fetchPageText(
  rawUrl: string,
  options: FetchPageOptions = {},
): Promise<string | null> {
  const result = await fetchPage(rawUrl, options);
  if (!result.ok) {
    return null;
  }
  return result.text ? result.text : null;
}
