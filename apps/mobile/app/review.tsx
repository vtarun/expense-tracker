import React, { useEffect, useRef, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import type {
  Candidate,
  Category,
  ExpenseInput,
} from "@expense-tracker/contracts";
import { useStore } from "../src/platform/store";
import { ExpenseForm } from "../src/features/expense-form";
import { Button, styles } from "../src/features/ui";
import { money } from "../src/domain/money";
import { today } from "../src/domain/dates";
export default function Review() {
  const { draft, setDraft, repo, refresh } = useStore();
  const [items, setItems] = useState<Candidate[]>(draft?.result.items ?? []),
    [categories, setCategories] = useState<Category[]>([]),
    [editing, setEditing] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    repo
      .categories()
      .then(setCategories)
      .catch(() => setError("Could not load categories."));
  }, [repo]);
  if (!draft)
    return (
      <View style={styles.content}>
        <Text style={styles.text}>No scan or voice corrections to review.</Text>
        <Button title="Back to expenses" onPress={() => router.replace("/")} />
      </View>
    );
  const item = items.find((x) => x.itemKey === editing);
  if (item) {
    const initial: Partial<ExpenseInput> = {
      name: item.name ?? "",
      date: item.date ?? "",
      categoryId: item.categoryId ?? "default-other",
      ...(item.amountPaise == null ? {} : { amountPaise: item.amountPaise }),
    };
    return (
      <View style={styles.page}>
        <Button
          title="Back to review"
          secondary
          onPress={() => setEditing(null)}
        />
        <ExpenseForm
          key={item.itemKey}
          initial={initial}
          categories={categories}
          busy={busy}
          addCategory={async (name) => {
            const c = await repo.addCategory(name);
            setCategories(await repo.categories());
            refresh();
            return c;
          }}
          save={async (input) => {
            const { expenseSchema } =
              await import("@expense-tracker/contracts");
            const parsed = expenseSchema.parse(input);
            setItems((previous) =>
              previous.map((x) =>
                x.itemKey === item.itemKey
                  ? { ...parsed, itemKey: x.itemKey, needsInput: [] }
                  : x,
              ),
            );
            setEditing(null);
          }}
        />
      </View>
    );
  }
  const save = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await repo.saveCapture(
        draft.result.captureId,
        items,
        draft.source,
        draft.hash,
      );
      refresh();
      setDraft(null);
      router.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this batch.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>
        {draft.source === "IMAGE"
          ? "Review your items"
          : "Complete missing details"}
      </Text>
      <Text style={styles.text}>
        {draft.source === "IMAGE"
          ? "Nothing from this scan has been saved yet. Check names, prices, categories and dates."
          : "Complete voice expenses have already been saved. Finish these remaining items to add them."}
      </Text>
      {draft.result.warnings.map((warning, i) => (
        <Text style={styles.error} key={i}>
          {warning}
        </Text>
      ))}
      {items.map((x) => (
        <View key={x.itemKey} style={styles.card}>
          <View style={styles.row}>
            <Text style={[styles.title, { flex: 1 }]}>
              {x.name ?? "Missing name"}
            </Text>
            <Text style={styles.title}>
              {x.amountPaise == null ? "Missing amount" : money(x.amountPaise)}
            </Text>
          </View>
          <Text style={styles.label}>
            {x.date ?? "Missing date"} ·{" "}
            {categories.find((c) => c.id === x.categoryId)?.name ??
              "Choose category"}
          </Text>
          {x.needsInput.length > 0 && (
            <Text style={styles.error}>
              Please correct: {x.needsInput.join(", ")}
            </Text>
          )}
          <View style={styles.row}>
            <Button
              title="Edit item"
              secondary
              disabled={busy}
              onPress={() => setEditing(x.itemKey)}
            />
            <Button
              title="Remove item"
              secondary
              disabled={busy}
              onPress={() =>
                setItems((previous) =>
                  previous.filter((y) => y.itemKey !== x.itemKey),
                )
              }
            />
          </View>
        </View>
      ))}
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {draft.source === "IMAGE" && (
        <Button
          title="Add missing item"
          secondary
          disabled={busy || items.length >= (draft.source === "IMAGE" ? 20 : 5)}
          onPress={() => {
            const key = `manual-${Date.now()}`;
            setItems((previous) => [
              ...previous,
              {
                itemKey: key,
                name: null,
                amountPaise: null,
                date: today(),
                categoryId: "default-other",
                needsInput: ["name", "amountPaise"],
              },
            ]);
            setEditing(key);
          }}
        />
      )}
      <Button
        title={busy ? "Saving…" : `Save ${items.length} items`}
        disabled={
          busy || !items.length || items.some((x) => x.needsInput.length > 0)
        }
        onPress={() => {
          void save();
        }}
      />
      <Button
        title="Discard unsaved items"
        secondary
        disabled={busy}
        onPress={() =>
          Alert.alert(
            "Discard these items?",
            "Already saved voice expenses will remain.",
            [
              { text: "Keep reviewing", style: "cancel" },
              {
                text: "Discard",
                style: "destructive",
                onPress: () => {
                  setDraft(null);
                  router.replace("/");
                },
              },
            ],
          )
        }
      />
    </ScrollView>
  );
}
