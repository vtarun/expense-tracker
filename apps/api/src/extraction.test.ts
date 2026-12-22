import { test, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { normalizeExtraction } from "./ai/normalize.js";
const context = {
  captureId: randomUUID(),
  today: "2026-12-01",
  timezone: "Asia/Kolkata",
  language: "en" as const,
  currency: "INR" as const,
  categories: [{ id: "other", name: "Other" }],
};
const item = (i: number) => ({
  name: `Item ${i}`,
  amountPaise: 100,
  date: "2026-12-01",
  categoryId: "other",
  needsInput: [],
});
test("voice keeps only the first five positions, retaining a missing amount for correction", () => {
  const items = Array.from({ length: 7 }, (_, i) => item(i));
  const raw = {
    items: items.map((x, i) =>
      i === 1 ? { ...x, amountPaise: null, needsInput: ["amountPaise"] } : x,
    ),
    warnings: [],
    hasMoreItems: false,
  };
  const result = normalizeExtraction(raw, context, "voice");
  expect(result.items.map((x) => x.name)).toEqual([
    "Item 0",
    "Item 1",
    "Item 2",
    "Item 3",
    "Item 4",
  ]);
  expect(result.items[1].amountPaise).toBeNull();
  expect(result.hasMoreItems).toBe(true);
  expect(result.warnings[0]).toContain("5 items");
});
test("twenty-one image items produce twenty review entries and an explicit warning", () => {
  const result = normalizeExtraction(
    {
      items: Array.from({ length: 21 }, (_, i) => item(i)),
      warnings: [],
      hasMoreItems: false,
    },
    context,
    "image",
  );
  expect(result.items).toHaveLength(20);
  expect(result.hasMoreItems).toBe(true);
  expect(result.warnings[0]).toContain("20 items");
});
test("unknown categories require correction and invalid financial data is rejected", () => {
  const result = normalizeExtraction(
    {
      items: [{ ...item(1), categoryId: "unknown" }],
      warnings: [],
      hasMoreItems: false,
    },
    context,
    "image",
  );
  expect(result.items[0].categoryId).toBeNull();
  expect(result.items[0].needsInput).toContain("categoryId");
  expect(() =>
    normalizeExtraction(
      {
        items: [{ ...item(1), amountPaise: -1 }],
        warnings: [],
        hasMoreItems: false,
      },
      context,
      "voice",
    ),
  ).toThrow();
});
