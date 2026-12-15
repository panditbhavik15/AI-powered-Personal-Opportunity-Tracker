// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Turns fetched HTML (or plain text) into clean text for the LLM.
// Removes scripts, styles, navigation and page chrome, then caps the length.

export const MAX_EXTRACTED_CHARS = 12000;

export interface ExtractTextResult {
  text: string;
  truncated: boolean;
}

const STRIP_ELEMENTS =
  /<(script|style|noscript|template|svg|nav|footer|aside|header|form|iframe|button)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  copy: "©",
  reg: "®",
  trade: "™",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith("#")) {
      const isHex = entity[1]?.toLowerCase() === "x";
      const code = Number.parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function normalizeWhitespace(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((line) => line.replace(/[ \t\f\v]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function capText(value: string): ExtractTextResult {
  if (value.length <= MAX_EXTRACTED_CHARS) {
    return { text: value, truncated: false };
  }
  return { text: value.slice(0, MAX_EXTRACTED_CHARS).trimEnd(), truncated: true };
}

export function extractText(raw: string, contentType = "text/html"): ExtractTextResult {
  if (contentType.split(";")[0].trim().toLowerCase() === "text/plain") {
    return capText(normalizeWhitespace(decodeEntities(raw)));
  }

  let value = raw;
  // Drop comments and the page chrome.
  value = value.replace(/<!--[\s\S]*?-->/g, " ");
  value = value.replace(STRIP_ELEMENTS, " ");
  // Keep block boundaries as line breaks.
  value = value.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)\b[^>]*>/gi, "\n");
  value = value.replace(/<li\b[^>]*>/gi, "\n- ");
  value = value.replace(/<[^>]+>/g, " ");
  value = decodeEntities(value);
  return capText(normalizeWhitespace(value));
}
