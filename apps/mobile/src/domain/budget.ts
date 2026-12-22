import { checkedSum } from "./money";
export function validateBudget(
  total: number,
  allocations: Record<string, number>,
): number {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    Object.values(allocations).some((v) => !Number.isSafeInteger(v) || v < 0)
  )
    throw new Error("Budgets must be nonnegative amounts.");
  const assigned = checkedSum(Object.values(allocations));
  if (assigned > total)
    throw new Error(
      "Increase the monthly total to cover your category budgets before saving.",
    );
  return total - assigned;
}
