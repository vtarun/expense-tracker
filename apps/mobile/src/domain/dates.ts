export function today(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function monthKey(date = new Date()): string {
  return today(date).slice(0, 7);
}
export function shiftMonth(month: string, step: number): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Invalid month");
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + step, 1));
  return date.toISOString().slice(0, 7);
}
export function monthRange(month: string): [string, string] {
  return [`${month}-01`, `${shiftMonth(month, 1)}-01`];
}
