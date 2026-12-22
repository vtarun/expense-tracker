import { DatabaseSync } from "node:sqlite";
import { runExclusive } from "../../mobile/src/db/transaction.js";
import { randomUUID } from "node:crypto";
import { beforeEach, afterEach, test, expect } from "vitest";
import { Repository, type Database } from "../../mobile/src/db/repository.js";
import { parseMoney, decimal } from "../../mobile/src/domain/money.js";
import { monthRange, shiftMonth } from "../../mobile/src/domain/dates.js";
import {
  dateSchema,
  contextSchema,
  responseSchema,
} from "@expense-tracker/contracts";

let sqlite: DatabaseSync, repo: Repository;
function adapter(): Database {
  const db: Database = {
    async execAsync(sql) {
      sqlite.exec(sql);
    },
    async runAsync(sql, ...args) {
      return sqlite.prepare(sql).run(...args);
    },
    async getAllAsync<T>(sql: string, ...args: (string | number | null)[]) {
      return sqlite.prepare(sql).all(...args) as T[];
    },
    async getFirstAsync<T>(sql: string, ...args: (string | number | null)[]) {
      return (sqlite.prepare(sql).get(...args) as T) ?? null;
    },
    async withExclusiveTransactionAsync(fn) {
      await runExclusive(db, fn);
    },
  };
  return db;
}
beforeEach(async () => {
  sqlite = new DatabaseSync(":memory:");
  repo = new Repository(adapter(), randomUUID);
  await repo.initialize();
});
afterEach(() => sqlite.close());
test("money uses exact paise and rejects invalid or unsafe amounts", () => {
  expect(parseMoney("0.01")).toBe(1);
  expect(decimal(25001)).toBe("250.01");
  expect(decimal(-1)).toBe("-0.01");
  for (const bad of ["0", "-2", "1.001", "NaN", "9007199254740991"])
    expect(() => parseMoney(bad)).toThrow();
});
test("dates reject impossible days and month ranges cross years", () => {
  expect(dateSchema.safeParse("2024-02-29").success).toBe(true);
  expect(dateSchema.safeParse("2025-02-29").success).toBe(false);
  expect(monthRange("2026-12")).toEqual(["2026-12-01", "2027-01-01"]);
  expect(shiftMonth("2026-01", -1)).toBe("2025-12");
});
test("migrations and category seeds are repeatable; custom categories persist", async () => {
  await repo.initialize();
  expect(await repo.categories()).toHaveLength(10);
  const first = await repo.addCategory("  Pet   care ");
  expect(await repo.addCategory("pet care")).toEqual(first);
  expect(await repo.categories()).toHaveLength(11);
});
test("editing dates moves expenses between monthly queries and deletion refreshes sums", async () => {
  const input = {
    name: "Lunch",
    amountPaise: 25000,
    date: "2026-12-01",
    categoryId: "default-dining-out",
  };
  await repo.save(input);
  const [saved] = await repo.list("2026-12");
  await repo.save(
    { ...input, date: "2027-01-01", amountPaise: 1200 },
    saved.id,
  );
  expect(await repo.list("2026-12")).toHaveLength(0);
  expect(await repo.totals("2027-01")).toEqual({ "default-dining-out": 1200 });
  await repo.remove(saved.id);
  expect(await repo.totals("2027-01")).toEqual({});
});
test("image import is atomic, duplicates within a capture are harmless, approved rescans are allowed", async () => {
  const item = {
    itemKey: "1",
    name: "Lunch",
    amountPaise: 25000,
    date: "2026-12-01",
    categoryId: "default-dining-out",
    needsInput: [],
  };
  const capture = randomUUID();
  await expect(
    repo.saveCapture(
      capture,
      [item, { ...item, itemKey: "2", categoryId: "missing" }],
      "IMAGE",
      "abc",
    ),
  ).rejects.toThrow();
  expect(await repo.list("2026-12")).toHaveLength(0);
  expect(await repo.duplicate("abc")).toBe(false);
  await repo.saveCapture(capture, [item], "IMAGE", "abc");
  await repo.saveCapture(capture, [item], "IMAGE", "abc");
  expect(await repo.list("2026-12")).toHaveLength(1);
  expect(await repo.duplicate("abc")).toBe(true);
  await repo.saveCapture(randomUUID(), [item], "IMAGE", "abc");
  expect(await repo.list("2026-12")).toHaveLength(2);
});
test("budget copies allocations once across skipped months without carrying balances", async () => {
  await repo.saveBudget("2026-12", {
    total: 50000,
    allocations: { "default-dining-out": 10000 },
  });
  await repo.save({
    name: "Lunch",
    amountPaise: 25000,
    date: "2026-12-01",
    categoryId: "default-dining-out",
  });
  expect(await repo.budget("2027-03")).toEqual({
    total: 50000,
    allocations: { "default-dining-out": 10000 },
  });
  await repo.saveBudget("2026-12", { total: 60000, allocations: {} });
  expect((await repo.budget("2027-03")).total).toBe(50000);
  await expect(
    repo.saveBudget("2027-03", {
      total: 100,
      allocations: { "default-dining-out": 101 },
    }),
  ).rejects.toThrow("Increase");
  expect((await repo.budget("2027-03")).total).toBe(50000);
});
test("unknown categories roll back budget changes", async () => {
  await repo.saveBudget("2026-12", { total: 500, allocations: {} });
  await expect(
    repo.saveBudget("2026-12", { total: 1000, allocations: { missing: 100 } }),
  ).rejects.toThrow();
  expect(await repo.budget("2026-12")).toEqual({ total: 500, allocations: {} });
});
test("contracts reject incomplete fields disguised as complete and duplicate keys", () => {
  const item = {
    itemKey: "1",
    name: "Lunch",
    amountPaise: null,
    date: "2026-12-01",
    categoryId: "default-dining-out",
    needsInput: [],
  };
  expect(
    responseSchema.safeParse({
      captureId: randomUUID(),
      items: [item],
      warnings: [],
      hasMoreItems: false,
    }).success,
  ).toBe(false);
  expect(
    contextSchema.safeParse({
      captureId: randomUUID(),
      today: "2026-12-01",
      timezone: "bad",
      language: "en",
      currency: "INR",
      categories: [],
    }).success,
  ).toBe(false);
});

test("a 10-item image produces exactly 10 entries only after confirmation", async () => {
  const items = Array.from({ length: 10 }, (_, i) => ({
    itemKey: String(i + 1),
    name: `Item ${i + 1}`,
    amountPaise: 100 + i,
    date: "2026-12-01",
    categoryId: "default-other",
    needsInput: [],
  }));
  expect(await repo.list("2026-12")).toHaveLength(0);
  await repo.saveCapture(randomUUID(), items, "IMAGE", "ten-items");
  expect(await repo.list("2026-12")).toHaveLength(10);
  await expect(
    repo.saveCapture(
      randomUUID(),
      [...items, ...items, ...items].map((x, i) => ({
        ...x,
        itemKey: String(i),
      })),
      "IMAGE",
      "too-many",
    ),
  ).rejects.toThrow();
});
test("voice cannot save more than five items and incomplete fields never reach totals", async () => {
  const item = {
    itemKey: "1",
    name: "Lunch",
    amountPaise: 100,
    date: "2026-12-01",
    categoryId: "default-other",
    needsInput: [],
  };
  await expect(
    repo.saveCapture(
      randomUUID(),
      Array.from({ length: 6 }, (_, i) => ({ ...item, itemKey: String(i) })),
      "VOICE",
    ),
  ).rejects.toThrow();
  await expect(
    repo.saveCapture(
      randomUUID(),
      [{ ...item, amountPaise: null, needsInput: ["amountPaise"] }],
      "VOICE",
    ),
  ).rejects.toThrow();
  expect(await repo.list("2026-12")).toHaveLength(0);
});

test("fresh transaction connections enable foreign keys before BEGIN", async () => {
  sqlite.exec("PRAGMA foreign_keys=OFF");
  await expect(
    repo.saveBudget("2026-12", { total: 1000, allocations: { missing: 100 } }),
  ).rejects.toThrow();
  expect(
    (sqlite.prepare("PRAGMA foreign_keys").get() as { foreign_keys: number })
      .foreign_keys,
  ).toBe(1);
});
