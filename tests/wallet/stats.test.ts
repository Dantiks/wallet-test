import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeMonthlyStats, type StatRow } from '../../src/wallet/stats.ts';

const row = (r: Partial<StatRow>): StatRow => ({
  fromOwn: false,
  toOwn: false,
  rootFromOwn: false,
  rootToOwn: false,
  depth: 0,
  amount: 0n,
  month: '2026-01',
  currency: 'USD',
  ...r,
});

test('own-account transfers are ignored', () => {
  const stats = computeMonthlyStats([
    row({
      fromOwn: true,
      toOwn: true,
      rootFromOwn: true,
      rootToOwn: true,
      amount: 100000n,
    }),
  ]);
  assert.deepEqual(stats, []);
});

test('refund lowers expense, reversed refund raises it again', () => {
  const purchase = row({ fromOwn: true, rootFromOwn: true, amount: 40000n });
  const refund = row({
    toOwn: true,
    rootFromOwn: true,
    depth: 1,
    amount: 40000n,
  });
  const reversal = row({
    fromOwn: true,
    rootFromOwn: true,
    depth: 2,
    amount: 40000n,
  });
  const [s] = computeMonthlyStats([purchase, refund, reversal]);
  assert.equal(s.expense, 40000n);
  assert.equal(s.income, 0n);
  assert.equal(s.count, 3);
});

test('currencies are never mixed', () => {
  const stats = computeMonthlyStats([
    row({ toOwn: true, rootToOwn: true, amount: 100n, currency: 'USD' }),
    row({ toOwn: true, rootToOwn: true, amount: 100n, currency: 'EUR' }),
  ]);
  assert.deepEqual(
    stats.map((s) => s.currency),
    ['EUR', 'USD'],
  );
});
