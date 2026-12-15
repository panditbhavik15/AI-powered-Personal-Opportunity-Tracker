// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

/**
 * Builds a bookmarklet that opens the import page with the current tab URL
 * already in the Source URL field. `origin` must be an http(s) origin.
 */
export function buildBookmarklet(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const target = `${cleanOrigin}/opportunities/import?url=`;
  const code = `(function(){window.open(${JSON.stringify(target)}+encodeURIComponent(location.href),"_blank","noopener")})()`;
  return `javascript:${code}`;
}
