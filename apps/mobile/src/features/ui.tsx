import React from 'react';
import { Pressable, Text, TextInput, View, StyleSheet, type TextInputProps } from 'react-native';
import { shiftMonth } from '../domain/dates';
export const colors = { ink: '#152b29', green: '#126c59', background: '#f3f6f1', muted: '#5f716b', border: '#d5e0d8', red: '#a62f35' };
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background }, content: { padding: 20, gap: 14, paddingBottom: 40 },
  heading: { fontSize: 28, fontWeight: '700', color: colors.ink }, label: { fontSize: 14, color: colors.muted },
  title: { fontSize: 18, fontWeight: '600', color: colors.ink }, text: { fontSize: 16, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  card: { padding: 18, borderRadius: 16, backgroundColor: '#fff', gap: 10, borderWidth: 1, borderColor: colors.border },
  error: { color: colors.red, fontSize: 15 }, input: { borderWidth: 1, borderColor: colors.border, padding: 13, borderRadius: 10, backgroundColor: '#fff', fontSize: 16, color: colors.ink },
});
export function Button({ title, onPress, disabled, secondary = false }: { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} disabled={disabled} style={({ pressed }) => ({ backgroundColor: secondary ? '#e5eee7' : colors.green, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, opacity: disabled ? .45 : pressed ? .7 : 1, alignItems: 'center' })}><Text style={{ color: secondary ? colors.green : 'white', fontWeight: '600', fontSize: 15 }}>{title}</Text></Pressable>;
}
export function Field({ label, ...props }: TextInputProps & { label: string }) { return <View style={{ gap: 6 }}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} style={styles.input} {...props} /></View>; }
export function MonthPicker({ month, setMonth }: { month: string; setMonth: (value: string) => void }) {
  const date = new Date(`${month}-01T12:00:00`);
  return <View style={styles.row}><Button title="Previous month" secondary onPress={() => setMonth(shiftMonth(month, -1))} /><Text accessibilityLiveRegion="polite" style={styles.text}>{date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</Text><Button title="Next month" secondary onPress={() => setMonth(shiftMonth(month, 1))} /></View>;
}
