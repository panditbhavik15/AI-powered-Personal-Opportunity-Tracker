"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useEffect, useRef, useState } from "react";
import { buildBookmarklet } from "@/lib/bookmarklet";

export function Bookmarklet() {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const value = buildBookmarklet(window.location.origin);
    setCode(value);
    linkRef.current?.setAttribute("href", value);
  }, []);

  async function copyCode() {
    if (!code) {
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-labelledby="bookmarklet-heading"
      className="space-y-3 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
    >
      <h2
        id="bookmarklet-heading"
        className="text-base font-semibold text-base-900 dark:text-base-100"
      >
        Bookmarklet
      </h2>
      <p className="text-sm text-base-600 dark:text-base-300">
        Drag this button to your bookmarks bar. On any opportunity page, click
        the bookmark. It opens this import page with the page URL filled in.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <a
          ref={linkRef}
          href="#"
          onClick={(event) => event.preventDefault()}
          className="inline-flex cursor-grab items-center rounded-md border border-accent-300 bg-accent-50 px-3.5 py-2 text-sm font-medium text-accent-800 hover:bg-accent-100 dark:border-accent-700 dark:bg-accent-900/40 dark:text-accent-100 dark:hover:bg-accent-900/60"
        >
          Import to OpportunityOS
        </a>
        <button
          type="button"
          onClick={copyCode}
          disabled={!code}
          className="rounded-md border border-base-300 px-3.5 py-2 text-sm font-medium text-base-800 hover:bg-base-100 disabled:opacity-60 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
        >
          {copied ? "Copied" : "Copy bookmarklet code"}
        </button>
      </div>
      <p className="text-xs text-base-500 dark:text-base-400">
        If drag and drop does not work, copy the code and paste it as the URL of
        a new bookmark.
      </p>
    </section>
  );
}
