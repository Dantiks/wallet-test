/**
 * Monthly income / expense of one user, computed from COMPLETED transactions.
 *
 * - A transfer between two accounts of the same user is neither income nor
 *   expense.
 * - A COMPLETED child of a COMPLETED parent reverses its parent (refund,
 *   chargeback, reversal of a refund...). It is booked against the category
 *   of the original (root) transaction with the sign flipped once per level:
 *   a refund of a purchase lowers expense, a reversed refund raises it again.
 * - A COMPLETED child of a HELD parent is the capture of a hold and counts as
 *   an ordinary transaction.
 * - Amounts in different currencies are never added: stats are per month and
 *   currency.
 */

export interface StatRow {
  fromOwn: boolean;
  toOwn: boolean;
  rootFromOwn: boolean;
  rootToOwn: boolean;
  depth: number;
  amount: bigint;
  month: string;
  currency: string;
}

export interface MonthlyStatValue {
  month: string;
  currency: string;
  income: bigint;
  expense: bigint;
  count: number;
}

export function computeMonthlyStats(rows: StatRow[]): MonthlyStatValue[] {
  const buckets = new Map<string, MonthlyStatValue>();

  for (const row of rows) {
    if (row.fromOwn && row.toOwn) continue; // own-account transfer

    const rootIsExpense = row.rootFromOwn && !row.rootToOwn;
    const rootIsIncome = row.rootToOwn && !row.rootFromOwn;
    if (!rootIsExpense && !rootIsIncome) continue; // reversal of an own transfer

    const sign = row.depth % 2 === 0 ? 1n : -1n;
    const key = `${row.month}|${row.currency}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        month: row.month,
        currency: row.currency,
        income: 0n,
        expense: 0n,
        count: 0,
      };
      buckets.set(key, bucket);
    }
    if (rootIsExpense) bucket.expense += sign * row.amount;
    else bucket.income += sign * row.amount;
    bucket.count += 1;
  }

  return [...buckets.values()].sort(
    (a, b) =>
      a.month.localeCompare(b.month) || a.currency.localeCompare(b.currency),
  );
}
