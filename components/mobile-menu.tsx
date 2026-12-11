"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { useEffect, useState } from "react";

interface NavItem {
  readonly href: string;
  readonly label: string;
}

export function MobileMenu({ links }: { links: ReadonlyArray<NavItem> }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="relative md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav-menu"
        onClick={() => setOpen((prev) => !prev)}
        className="rounded-md border border-base-300 bg-white px-3 py-1.5 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:bg-base-900 dark:text-base-100 dark:hover:bg-base-800"
      >
        {open ? "Close" : "Menu"}
      </button>

      {open && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile navigation"
          className="absolute right-0 z-40 mt-2 w-48 rounded-lg border border-base-200 bg-white p-1.5 shadow-lg dark:border-base-700 dark:bg-base-900"
        >
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:text-base-100 dark:hover:bg-base-800"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
