import { decimal } from "../domain/money";
import type { Expense } from "../db/repository";
import type { Category } from "@expense-tracker/contracts";
function cell(value: string): string {
  const safe = /^[\s]*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
export function expensesCsv(
  expenses: Expense[],
  categories: Category[],
): string {
  return (
    "\ufeff" +
    [
      "Date,Name,Category,Amount (INR)",
      ...expenses.map((x) =>
        [
          x.date,
          x.name,
          categories.find((c) => c.id === x.categoryId)?.name ?? "Other",
          decimal(x.amountPaise),
        ]
          .map(cell)
          .join(","),
      ),
    ].join("\r\n")
  );
}
