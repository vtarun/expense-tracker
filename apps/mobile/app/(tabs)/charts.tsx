import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { MonthPicker, styles } from "../../src/features/ui";
import { useMonthData } from "../../src/features/month-data";
import { monthKey } from "../../src/domain/dates";
import { checkedSum, money } from "../../src/domain/money";
const palette = [
  "#126c59",
  "#60a181",
  "#e4b651",
  "#c57d56",
  "#778fb3",
  "#9d7fac",
  "#a9ba6f",
  "#618688",
  "#b85f6a",
  "#9b957b",
];
export default function Charts() {
  const [month, setMonth] = useState(monthKey());
  const { categories, totals, error } = useMonthData(month);
  const total = checkedSum(Object.values(totals));
  let start = -Math.PI / 2;
  const data = categories
    .filter((c) => totals[c.id] > 0)
    .map((c, i) => ({
      ...c,
      spent: totals[c.id],
      color: palette[i % palette.length],
    }));
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Where it goes</Text>
      <MonthPicker month={month} setMonth={setMonth} />
      {!!error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.card}>
        <Text style={styles.label}>MONTHLY TOTAL</Text>
        <Text style={styles.heading}>{money(total)}</Text>
        {!total ? (
          <Text style={styles.text}>
            Add expenses to see your spending chart.
          </Text>
        ) : (
          <View
            accessible
            accessibilityLabel="Monthly spending pie chart. Category amounts and percentages are listed below."
            style={{ alignItems: "center" }}
          >
            <Svg width={240} height={240} viewBox="0 0 240 240">
              {data.map((c) => {
                const angle = (c.spent / total) * Math.PI * 2,
                  end = start + angle;
                const path = `M120 120 L${120 + Math.cos(start) * 105} ${120 + Math.sin(start) * 105} A105 105 0 ${angle > Math.PI ? 1 : 0} 1 ${120 + Math.cos(end) * 105} ${120 + Math.sin(end) * 105} Z`;
                start = end;
                return c.spent === total ? (
                  <Circle key={c.id} cx={120} cy={120} r={105} fill={c.color} />
                ) : (
                  <Path key={c.id} d={path} fill={c.color} />
                );
              })}
            </Svg>
          </View>
        )}
      </View>
      {data.map((c) => (
        <View key={c.id} style={[styles.card, styles.row]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: c.color }]}>{c.name}</Text>
            <Text style={styles.label}>
              {((c.spent / total) * 100).toFixed(1)}%
            </Text>
          </View>
          <Text style={styles.title}>{money(c.spent)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
