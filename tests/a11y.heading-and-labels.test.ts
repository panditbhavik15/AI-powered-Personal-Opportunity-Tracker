import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/opportunities",
}));

const { OpportunityForm } = await import("@/components/opportunity-form");
const { OpportunityFilters } = await import("@/components/opportunity-filters");
const { OpportunitiesView } = await import("@/components/opportunities-view");
const { default: ImportOpportunityPage } = await import(
  "@/app/opportunities/import/page"
);

function assertOrderedHeadings(html: string) {
  const levels = Array.from(html.matchAll(/<h([1-6])\b/g)).map((m) => Number(m[1]));
  for (let i = 1; i < levels.length; i++) {
    expect(levels[i]).toBeLessThanOrEqual(levels[i - 1] + 1);
  }
  return levels;
}

function assertAllControlsLabeled(html: string) {
  const labelTargets = new Set(
    Array.from(html.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)).map((m) => m[1]),
  );

  const controls = Array.from(
    html.matchAll(/<(input|select|textarea)\b([^>]*)>/g),
  );
  expect(controls.length).toBeGreaterThan(0);

  for (const [, , attrs] of controls) {
    const idMatch = /\bid="([^"]+)"/.exec(attrs);
    const hasAriaLabel = /\baria-label="[^"]+"/.test(attrs);
    const hasAriaLabelledBy = /\baria-labelledby="[^"]+"/.test(attrs);
    const hasLabelFor = idMatch ? labelTargets.has(idMatch[1]) : false;
    expect(hasLabelFor || hasAriaLabel || hasAriaLabelledBy).toBe(true);
  }
}

describe("a11y.heading-and-labels", () => {
  it("renders ImportOpportunityPage with one h1, ordered headings, and labeled inputs", () => {
    const html = renderToStaticMarkup(React.createElement(ImportOpportunityPage));
    const levels = assertOrderedHeadings(html);
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    assertAllControlsLabeled(html);
  });

  it("ensures every control in OpportunityForm and OpportunityFilters has a label", () => {
    const formHtml = renderToStaticMarkup(
      React.createElement(OpportunityForm, {
        action: async () => ({}),
        submitLabel: "Save",
        cancelHref: "/opportunities",
      }),
    );
    assertAllControlsLabeled(formHtml);

    const filtersHtml = renderToStaticMarkup(
      React.createElement(OpportunityFilters, {}),
    );
    assertAllControlsLabeled(filtersHtml);
  });

  it("renders OpportunitiesView badges with explicit text and labeled controls", () => {
    const html = renderToStaticMarkup(
      React.createElement(OpportunitiesView, {
        items: [
          {
            id: "opp-1",
            title: "ML Internship",
            organization: "Acme AI",
            category: "INTERNSHIP",
            status: "DISCOVERED",
            deadlineIso: "2020-01-01T00:00:00.000Z",
            deadlineFallback: "Jan 1, 2020",
            deadlineTimezone: "Asia/Kolkata",
            location: "Bengaluru",
            isRemote: true,
          },
        ],
      }),
    );
    expect(html).toContain("Expired");
    expect(html).toContain("Discovered");
    assertAllControlsLabeled(html);
  });

  it("shows a fit score badge only when a score exists, in the same deadline order", () => {
    const html = renderToStaticMarkup(
      React.createElement(OpportunitiesView, {
        items: [
          {
            id: "opp-1",
            title: "First by deadline",
            organization: "Acme",
            category: "INTERNSHIP",
            status: "DISCOVERED",
            deadlineIso: "2026-12-20T00:00:00.000Z",
            deadlineFallback: "Dec 20, 2026",
            deadlineTimezone: "Asia/Kolkata",
            location: null,
            isRemote: false,
            fitScore: 85,
          },
          {
            id: "opp-2",
            title: "Second by deadline",
            organization: "Beta",
            category: "JOB",
            status: "DISCOVERED",
            deadlineIso: "2027-01-10T00:00:00.000Z",
            deadlineFallback: "Jan 10, 2027",
            deadlineTimezone: "Asia/Kolkata",
            location: null,
            isRemote: false,
            fitScore: null,
          },
        ],
      }),
    );
    expect(html).toContain("Fit 85");
    expect(html).not.toContain("Fit 0");
    expect(html).not.toContain("Fit null");
    expect(html.indexOf("First by deadline")).toBeLessThan(
      html.indexOf("Second by deadline"),
    );
  });

  it("contains no dangerouslySetInnerHTML in app, components, or lib", () => {
    const roots = ["app", "components", "lib"];
    for (const dir of roots) {
      const stack = [path.resolve(process.cwd(), dir)];
      while (stack.length > 0) {
        const current = stack.pop()!;
        for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
          const full = path.join(current, entry.name);
          if (entry.isDirectory()) {
            stack.push(full);
          } else if (/\.(ts|tsx)$/.test(entry.name)) {
            const content = fs.readFileSync(full, "utf8");
            expect(content).not.toContain("dangerouslySetInnerHTML");
          }
        }
      }
    }
  });
});
