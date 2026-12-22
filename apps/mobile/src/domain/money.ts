export function parseMoney(value: string, allowZero = false): number {
  const text = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text))
    throw new Error("Enter a rupee amount with at most two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result) || result < (allowZero ? 0 : 1))
    throw new Error("Enter a valid positive amount.");
  return result;
}
export function decimal(paise: number): string {
  if (!Number.isSafeInteger(paise)) throw new Error("Invalid money value");
  const sign = paise < 0 ? "-" : "";
  const amount = Math.abs(paise);
  return `${sign}${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, "0")}`;
}
export function money(paise: number): string {
  return `₹${decimal(paise)}`;
}
export function checkedSum(values: number[]): number {
  const result = values.reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(result))
    throw new Error("The total amount is too large.");
  return result;
}
