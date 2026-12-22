import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import type { Category } from "@expense-tracker/contracts";
import { useStore } from "../platform/store";
import type { Budget, Expense } from "../db/repository";
export function useMonthData(month: string, includeBudget = false) {
  const { repo, revision } = useStore();
  const [data, setData] = useState<{
    categories: Category[];
    expenses: Expense[];
    totals: Record<string, number>;
    budget: Budget;
  }>({
    categories: [],
    expenses: [],
    totals: {},
    budget: { total: 0, allocations: {} },
  });
  const [error, setError] = useState("");
  useFocusEffect(
    useCallback(() => {
      let live = true;
      setError("");
      (async () => {
        const [categories, expenses, totals, budget] = await Promise.all([
          repo.categories(),
          repo.list(month),
          repo.totals(month),
          includeBudget
            ? repo.budget(month)
            : Promise.resolve({ total: 0, allocations: {} }),
        ]);
        if (live) setData({ categories, expenses, totals, budget });
      })().catch(() => {
        if (live) setError("Could not load this month. Please reopen the tab.");
      });
      return () => {
        live = false;
      };
    }, [repo, month, revision, includeBudget]),
  );
  return { ...data, error };
}
