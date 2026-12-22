import React, { useState } from "react";
import { Text, View, ScrollView } from "react-native";
import {
  expenseSchema,
  type Category,
  type ExpenseInput,
} from "@expense-tracker/contracts";
import { decimal, parseMoney } from "../domain/money";
import { today } from "../domain/dates";
import { Button, Field, styles } from "./ui";
export function ExpenseForm({
  initial,
  categories,
  addCategory,
  save,
  busy,
}: {
  initial?: Partial<ExpenseInput>;
  categories: Category[];
  addCategory: (name: string) => Promise<Category>;
  save: (input: ExpenseInput) => Promise<void>;
  busy: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? ""),
    [amount, setAmount] = useState(
      initial?.amountPaise != null ? decimal(initial.amountPaise) : "",
    );
  const [date, setDate] = useState(initial?.date ?? today()),
    [categoryId, setCategory] = useState(
      initial?.categoryId ?? "default-other",
    );
  const [custom, setCustom] = useState(""),
    [error, setError] = useState(""),
    [adding, setAdding] = useState(false);
  const submit = async () => {
    setError("");
    try {
      const input = { name, amountPaise: parseMoney(amount), date, categoryId };
      const parsed = expenseSchema.safeParse(input);
      if (!parsed.success) {
        const field = parsed.error.issues[0]?.path[0];
        throw new Error(
          field === "date"
            ? "Enter a real date as YYYY-MM-DD."
            : field === "name"
              ? "Enter an expense name (up to 120 characters)."
              : "Check the amount and category before saving.",
        );
      }
      await save(parsed.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save expense.");
    }
  };
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Field
        label="Expense name"
        value={name}
        onChangeText={setName}
        maxLength={120}
      />
      <Field
        label="Amount (₹)"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Field
        label="Date (YYYY-MM-DD)"
        value={date}
        onChangeText={setDate}
        maxLength={10}
      />
      <Text style={styles.label}>Category</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {categories.map((c) => (
          <Button
            key={c.id}
            title={`${c.id === categoryId ? "✓ " : ""}${c.name}`}
            secondary={c.id !== categoryId}
            onPress={() => setCategory(c.id)}
          />
        ))}
      </View>
      <Field
        label="New category"
        value={custom}
        onChangeText={setCustom}
        maxLength={60}
      />
      <Button
        title="Add category"
        secondary
        disabled={!custom.trim() || busy || adding}
        onPress={() => {
          setAdding(true);
          addCategory(custom)
            .then((c) => {
              setCategory(c.id);
              setCustom("");
            })
            .catch(() => setError("Could not create category."))
            .finally(() => setAdding(false));
        }}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <Button
        title={busy ? "Saving…" : "Save expense"}
        disabled={busy || adding}
        onPress={() => {
          void submit();
        }}
      />
    </ScrollView>
  );
}
