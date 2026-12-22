import React, { useEffect, useRef, useState } from "react";
import { Text } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import type { Category, ExpenseInput } from "@expense-tracker/contracts";
import { ExpenseForm } from "../src/features/expense-form";
import { useStore } from "../src/platform/store";
import type { Expense } from "../src/db/repository";
export default function ExpenseScreen() {
  const { id, month } = useLocalSearchParams<{ id?: string; month?: string }>();
  const { repo, refresh } = useStore();
  const lock = useRef(false);
  const [categories, setCategories] = useState<Category[]>([]),
    [initial, setInitial] = useState<Expense | undefined>(),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    (async () => {
      setCategories(await repo.categories());
      if (id && month) {
        const existing = (await repo.list(month)).find((x) => x.id === id);
        if (!existing) throw new Error("Expense no longer exists.");
        setInitial(existing);
      }
      setReady(true);
    })().catch(() => setError("Could not load this expense."));
  }, [id, month, repo]);
  if (error) return <Text>{error}</Text>;
  if (!ready) return <Text>Loading…</Text>;
  const save = async (input: ExpenseInput) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await repo.save(input, id);
      refresh();
      router.back();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <ExpenseForm
      initial={initial}
      categories={categories}
      busy={busy}
      addCategory={async (name) => {
        const c = await repo.addCategory(name);
        setCategories(await repo.categories());
        refresh();
        return c;
      }}
      save={save}
    />
  );
}
