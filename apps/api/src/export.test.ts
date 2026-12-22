import { test, expect } from "vitest";
import { expensesCsv } from "../../mobile/src/features/csv.js";
test("CSV keeps exact INR values, quotes fields and neutralizes formula prefixes", () => {
  const csv = expensesCsv(
    [
      {
        id: "a",
        name: "=SUM(A1)",
        amountPaise: 12345,
        date: "2026-12-01",
        categoryId: "c",
        source: "MANUAL",
      },
    ],
    [{ id: "c", name: 'Food, "home"' }],
  );
  expect(csv).toContain('"\'=SUM(A1)"');
  expect(csv).toContain('"123.45"');
  expect(csv).toContain('"Food, ""home"""');
});
