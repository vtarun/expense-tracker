import {
  expenseSchema,
  type ExpenseInput,
  type Category,
  type Candidate,
} from "@expense-tracker/contracts";
import { monthRange } from "../domain/dates";
import { checkedSum } from "../domain/money";
import { validateBudget } from "../domain/budget";
import { schema } from "./schema";

// The interface keeps repositories testable with SQLite outside React Native.
export interface Database {
  execAsync(sql: string): Promise<void>;
  runAsync(
    sql: string,
    ...params: (string | number | null)[]
  ): Promise<unknown>;
  getAllAsync<T>(
    sql: string,
    ...params: (string | number | null)[]
  ): Promise<T[]>;
  getFirstAsync<T>(
    sql: string,
    ...params: (string | number | null)[]
  ): Promise<T | null>;
  withExclusiveTransactionAsync(
    task: (transaction: Database) => Promise<void>,
  ): Promise<void>;
}
export type Expense = ExpenseInput & {
  id: string;
  source: "MANUAL" | "VOICE" | "IMAGE";
};
export type Budget = { total: number; allocations: Record<string, number> };
export const defaultCategories = [
  "Dining out",
  "Groceries",
  "Transport",
  "Shopping",
  "Bills",
  "Health",
  "Entertainment",
  "Education",
  "Travel",
  "Other",
];
export class Repository {
  constructor(
    private db: Database,
    private uuid: () => string,
    private clock = () => new Date().toISOString(),
  ) {}
  async initialize() {
    await this.db.execAsync(
      "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;",
    );
    const row = await this.db.getFirstAsync<{ user_version: number }>(
      "PRAGMA user_version",
    );
    if ((row?.user_version ?? 0) > 1)
      throw new Error("This database needs a newer app version.");
    await this.db.withExclusiveTransactionAsync(async (tx) => {
      if (!row?.user_version) {
        await tx.execAsync(schema);
        await tx.execAsync("PRAGMA user_version = 1;");
      }
      const now = this.clock();
      for (const name of defaultCategories) {
        const key = name.toLowerCase();
        await tx.runAsync(
          "INSERT OR IGNORE INTO categories VALUES (?, ?, ?, 1, ?, ?)",
          `default-${key.replaceAll(" ", "-")}`,
          name,
          key,
          now,
          now,
        );
      }
    });
  }
  categories() {
    return this.db.getAllAsync<Category>(
      "SELECT id, name FROM categories ORDER BY name",
    );
  }
  async addCategory(input: string) {
    const name = input.trim().replace(/\s+/g, " ");
    if (!name || name.length > 60)
      throw new Error("Category name must contain 1–60 characters.");
    const existing = await this.db.getFirstAsync<Category>(
      "SELECT id, name FROM categories WHERE normalized_name = ?",
      name.toLowerCase(),
    );
    if (existing) return existing;
    const id = this.uuid(),
      now = this.clock();
    await this.db.runAsync(
      "INSERT INTO categories VALUES (?, ?, ?, 0, ?, ?)",
      id,
      name,
      name.toLowerCase(),
      now,
      now,
    );
    return { id, name };
  }
  async list(month: string) {
    return this.db.getAllAsync<Expense>(
      "SELECT id, name, amount_paise AS amountPaise, expense_date AS date, category_id AS categoryId, source FROM expenses WHERE expense_date >= ? AND expense_date < ? ORDER BY expense_date DESC, created_at DESC",
      ...monthRange(month),
    );
  }
  async save(input: ExpenseInput, id?: string) {
    const item = expenseSchema.parse(input),
      now = this.clock();
    if (id)
      await this.db.runAsync(
        "UPDATE expenses SET name=?, amount_paise=?, expense_date=?, category_id=?, updated_at=? WHERE id=?",
        item.name,
        item.amountPaise,
        item.date,
        item.categoryId,
        now,
        id,
      );
    else
      await this.db.runAsync(
        "INSERT INTO expenses VALUES (?,?,?,?,?,?,NULL,NULL,?,?)",
        this.uuid(),
        item.name,
        item.amountPaise,
        item.date,
        item.categoryId,
        "MANUAL",
        now,
        now,
      );
  }
  remove(id: string) {
    return this.db.runAsync("DELETE FROM expenses WHERE id = ?", id);
  }
  async saveCapture(
    captureId: string,
    items: Candidate[],
    source: "VOICE" | "IMAGE",
    hash?: string,
  ) {
    if (!items.length || items.length > (source === "VOICE" ? 5 : 20))
      throw new Error("Invalid item count.");
    if (new Set(items.map((x) => x.itemKey)).size !== items.length)
      throw new Error("Duplicate item keys.");
    await this.db.withExclusiveTransactionAsync(async (tx) => {
      const categories = await tx.getAllAsync<Category>(
        "SELECT id,name FROM categories",
      );
      for (const candidate of items) {
        if (candidate.needsInput.length)
          throw new Error("Please complete missing details.");
        const item = expenseSchema.parse({
          name: candidate.name,
          amountPaise: candidate.amountPaise,
          date: candidate.date,
          categoryId: candidate.categoryId,
        });
        if (!categories.some((c) => c.id === item.categoryId))
          throw new Error("Choose an existing category.");
        const now = this.clock();
        await tx.runAsync(
          "INSERT INTO expenses VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(capture_id,source_item_key) DO NOTHING",
          this.uuid(),
          item.name,
          item.amountPaise,
          item.date,
          item.categoryId,
          source,
          captureId,
          candidate.itemKey,
          now,
          now,
        );
      }
      if (source === "IMAGE") {
        if (!hash) throw new Error("Missing image fingerprint.");
        await tx.runAsync(
          "INSERT INTO image_scans VALUES (?,?,?,?) ON CONFLICT(capture_id) DO NOTHING",
          this.uuid(),
          hash,
          captureId,
          this.clock(),
        );
      }
    });
  }
  async duplicate(hash: string) {
    return !!(await this.db.getFirstAsync(
      "SELECT id FROM image_scans WHERE image_sha256=? LIMIT 1",
      hash,
    ));
  }
  async totals(month: string) {
    const rows = await this.db.getAllAsync<{
      categoryId: string;
      spent: number;
    }>(
      "SELECT category_id AS categoryId, SUM(amount_paise) AS spent FROM expenses WHERE expense_date >= ? AND expense_date < ? GROUP BY category_id",
      ...monthRange(month),
    );
    checkedSum(rows.map((x) => x.spent));
    return Object.fromEntries(rows.map((x) => [x.categoryId, x.spent]));
  }
  async ensureBudget(month: string) {
    monthRange(month);
    await this.db.withExclusiveTransactionAsync(async (tx) => {
      if (
        await tx.getFirstAsync(
          "SELECT id FROM monthly_budgets WHERE month_key=?",
          month,
        )
      )
        return;
      // Skipped months inherit the most recent earlier plan, with no balance carryover.
      const prior = await tx.getFirstAsync<{ id: string; total_paise: number }>(
        "SELECT id,total_paise FROM monthly_budgets WHERE month_key < ? ORDER BY month_key DESC LIMIT 1",
        month,
      );
      const id = this.uuid(),
        now = this.clock();
      await tx.runAsync(
        "INSERT INTO monthly_budgets VALUES (?,?,?,?,?)",
        id,
        month,
        prior?.total_paise ?? 0,
        now,
        now,
      );
      if (prior) {
        const allocations = await tx.getAllAsync<{
          category_id: string;
          amount_paise: number;
        }>(
          "SELECT category_id,amount_paise FROM category_budgets WHERE monthly_budget_id=?",
          prior.id,
        );
        for (const a of allocations)
          await tx.runAsync(
            "INSERT INTO category_budgets VALUES (?,?,?,?,?,?)",
            this.uuid(),
            id,
            a.category_id,
            a.amount_paise,
            now,
            now,
          );
      }
    });
  }
  async budget(month: string): Promise<Budget> {
    await this.ensureBudget(month);
    const row = await this.db.getFirstAsync<{
      id: string;
      total_paise: number;
    }>("SELECT id,total_paise FROM monthly_budgets WHERE month_key=?", month);
    const allocations = await this.db.getAllAsync<{
      category_id: string;
      amount_paise: number;
    }>(
      "SELECT category_id,amount_paise FROM category_budgets WHERE monthly_budget_id=?",
      row!.id,
    );
    return {
      total: row!.total_paise,
      allocations: Object.fromEntries(
        allocations.map((x) => [x.category_id, x.amount_paise]),
      ),
    };
  }
  async saveBudget(month: string, input: Budget) {
    validateBudget(input.total, input.allocations);
    await this.ensureBudget(month);
    await this.db.withExclusiveTransactionAsync(async (tx) => {
      const row = await tx.getFirstAsync<{ id: string }>(
        "SELECT id FROM monthly_budgets WHERE month_key=?",
        month,
      );
      const now = this.clock();
      await tx.runAsync(
        "UPDATE monthly_budgets SET total_paise=?,updated_at=? WHERE id=?",
        input.total,
        now,
        row!.id,
      );
      await tx.runAsync(
        "DELETE FROM category_budgets WHERE monthly_budget_id=?",
        row!.id,
      );
      for (const [category, amount] of Object.entries(input.allocations))
        await tx.runAsync(
          "INSERT INTO category_budgets VALUES (?,?,?,?,?,?)",
          this.uuid(),
          row!.id,
          category,
          amount,
          now,
          now,
        );
    });
  }
}
