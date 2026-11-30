/**
 * Formats integer cents as a USD currency string (e.g., 20050 -> "$200.50").
 */
export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

/**
 * Converts a dollar input string or number into integer cents safely.
 */
export function dollarsToCents(amount: string | number): number {
  const numeric = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(numeric)) {
    return 0;
  }
  return Math.round(numeric * 100);
}

/**
 * Formats integer cents for numeric dollar input fields (e.g., 20050 -> "200.50").
 */
export function centsToDollarsInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
