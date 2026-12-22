import React, { useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useStore } from "../../src/platform/store";
import { useMonthData } from "../../src/features/month-data";
import { Button, MonthPicker, styles } from "../../src/features/ui";
import { monthKey } from "../../src/domain/dates";
import { checkedSum, money } from "../../src/domain/money";
import { expensesCsv } from "../../src/features/csv";
export default function Expenses() {
  const [month, setMonth] = useState(monthKey()),
    [busy, setBusy] = useState(false);
  const { expenses, categories, totals, error } = useMonthData(month);
  const { repo, refresh } = useStore();
  const exportCsv = async () => {
    setBusy(true);
    let file: File | undefined;
    try {
      if (!(await Sharing.isAvailableAsync()))
        throw new Error("File sharing is unavailable on this phone.");
      file = new File(Paths.cache, `expenses-${month}.csv`);
      file.write(expensesCsv(expenses, categories));
      await Sharing.shareAsync(file.uri, {
        mimeType: "text/csv",
        dialogTitle: "Export monthly expenses",
      });
    } catch (e) {
      Alert.alert(
        "Export",
        e instanceof Error ? e.message : "Could not export CSV.",
      );
    } finally {
      if (file?.exists) file.delete();
      setBusy(false);
    }
  };
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Your spending</Text>
      <MonthPicker month={month} setMonth={setMonth} />
      <View style={styles.card}>
        <Text style={styles.label}>TOTAL SPENT</Text>
        <Text style={styles.heading}>
          {money(checkedSum(Object.values(totals)))}
        </Text>
        <Text style={styles.label}>
          {expenses.length} expenses · stored on this phone
        </Text>
      </View>
      <View style={styles.row}>
        <Button title="+ Add expense" onPress={() => router.push("/expense")} />
        <Button
          title="Voice / Image"
          secondary
          onPress={() => router.push("/capture")}
        />
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!expenses.length && (
        <View style={styles.card}>
          <Text style={styles.title}>A fresh month</Text>
          <Text style={styles.text}>
            Add your first expense to start tracking.
          </Text>
        </View>
      )}
      {expenses.map((x) => (
        <View key={x.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={[styles.title, { flex: 1 }]}>{x.name}</Text>
            <Text style={styles.title}>{money(x.amountPaise)}</Text>
          </View>
          <Text style={styles.label}>
            {x.date} · {categories.find((c) => c.id === x.categoryId)?.name}
          </Text>
          <View style={styles.row}>
            <Button
              title="Edit"
              secondary
              onPress={() =>
                router.push({
                  pathname: "/expense",
                  params: { id: x.id, month },
                })
              }
            />
            <Button
              title="Delete"
              secondary
              onPress={() =>
                Alert.alert("Delete expense?", x.name, [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => {
                      repo
                        .remove(x.id)
                        .then(refresh)
                        .catch(() => Alert.alert("Could not delete expense."));
                    },
                  },
                ])
              }
            />
          </View>
        </View>
      ))}
      <Button
        title={busy ? "Exporting…" : "Export this month as CSV"}
        secondary
        disabled={busy}
        onPress={() => {
          void exportCsv();
        }}
      />
      <Text style={styles.label}>
        Data stays on this phone. Uninstalling the app or losing your phone can
        lose records. CSV export is for external use; restore is not included.
      </Text>
    </ScrollView>
  );
}
