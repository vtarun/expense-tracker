import React, { useEffect, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { MonthPicker, Button, Field, styles } from "../../src/features/ui";
import { useMonthData } from "../../src/features/month-data";
import { useStore } from "../../src/platform/store";
import { monthKey } from "../../src/domain/dates";
import { checkedSum, decimal, money, parseMoney } from "../../src/domain/money";
export default function BudgetScreen() {
  const [month, setMonth] = useState(monthKey());
  const {
    budget,
    categories,
    totals,
    error: loadError,
  } = useMonthData(month, true);
  const { repo, refresh } = useStore();
  const [total, setTotal] = useState("0.00"),
    [allocations, setAllocations] = useState<Record<string, string>>({});
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [editing, setEditing] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (!editing) {
      setTotal(decimal(budget.total));
      setAllocations(
        Object.fromEntries(
          Object.entries(budget.allocations).map(([k, v]) => [k, decimal(v)]),
        ),
      );
    }
  }, [budget, editing]);
  const spent = checkedSum(Object.values(totals)),
    unallocated = budget.total - checkedSum(Object.values(budget.allocations));
  let draftUnallocated: number | null = null;
  if (editing) {
    try {
      draftUnallocated =
        parseMoney(total, true) -
        checkedSum(
          Object.values(allocations)
            .filter((v) => v.trim())
            .map((v) => parseMoney(v, true)),
        );
    } catch {
      /* Incomplete text remains editable. */
    }
  }
  const save = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const values = Object.fromEntries(
        Object.entries(allocations)
          .filter(([, v]) => v.trim() !== "")
          .map(([k, v]) => [k, parseMoney(v, true)]),
      );
      await repo.saveBudget(month, {
        total: parseMoney(total, true),
        allocations: values,
      });
      refresh();
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save budget.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  };
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.heading}>Room to spend</Text>
      <MonthPicker
        month={month}
        setMonth={(m) => {
          if (!busy) {
            setEditing(false);
            setError("");
            setMonth(m);
          }
        }}
      />
      <View style={styles.card}>
        <Text style={styles.label}>PLANNED · {money(budget.total)}</Text>
        <Text style={styles.heading}>{money(budget.total - spent)}</Text>
        <Text style={styles.text}>remaining · spent {money(spent)}</Text>
        <Text style={styles.label}>Unallocated: {money(unallocated)}</Text>
        {spent > budget.total && (
          <Text style={styles.error}>
            You are {money(spent - budget.total)} over your monthly planned
            budget.
          </Text>
        )}
      </View>
      {editing && draftUnallocated != null && (
        <Text style={draftUnallocated < 0 ? styles.error : styles.text}>
          {draftUnallocated < 0
            ? `Increase your total by ${money(-draftUnallocated)} to cover these allocations.`
            : `Unallocated after these changes: ${money(draftUnallocated)}`}
        </Text>
      )}
      {!!(error || loadError) && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error || loadError}
        </Text>
      )}
      {!editing ? (
        <Button title="Edit monthly budget" onPress={() => setEditing(true)} />
      ) : (
        <Field
          label="Monthly total (₹)"
          keyboardType="decimal-pad"
          value={total}
          onChangeText={setTotal}
        />
      )}
      {categories.map((c) => {
        const planned = budget.allocations[c.id],
          actual = totals[c.id] ?? 0;
        return (
          <View key={c.id} style={styles.card}>
            <Text style={styles.title}>{c.name}</Text>
            {editing ? (
              <Field
                label={`${c.name} budget (₹)`}
                keyboardType="decimal-pad"
                placeholder="No budget set"
                value={allocations[c.id] ?? ""}
                onChangeText={(v) =>
                  setAllocations((previous) => ({ ...previous, [c.id]: v }))
                }
              />
            ) : (
              <>
                <Text style={styles.label}>
                  {planned == null
                    ? "No budget set"
                    : `Planned ${money(planned)} · Remaining ${money(planned - actual)}`}
                </Text>
                <Text style={styles.text}>Spent {money(actual)}</Text>
                {planned != null && actual > planned && (
                  <Text style={styles.error}>
                    {c.name} is {money(actual - planned)} over its{" "}
                    {money(planned)} budget.
                  </Text>
                )}
              </>
            )}
          </View>
        );
      })}
      {editing && (
        <View style={{ gap: 10 }}>
          <Button
            title={busy ? "Saving…" : "Save budget"}
            disabled={busy}
            onPress={() => {
              void save();
            }}
          />
          <Button
            title="Cancel changes"
            secondary
            disabled={busy}
            onPress={() => {
              setEditing(false);
              setError("");
            }}
          />
        </View>
      )}
      <Text style={styles.label}>
        New months copy your planned amounts. Unspent money and overspending do
        not carry forward.
      </Text>
    </ScrollView>
  );
}
