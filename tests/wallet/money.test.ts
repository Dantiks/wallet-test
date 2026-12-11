import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatMoney,
  parseDbMoney,
  parseMoney,
} from '../../src/wallet/money.ts';

test('parses valid amounts to cents', () => {
  assert.equal(parseMoney('10'), 1000n);
  assert.equal(parseMoney('10.5'), 1050n);
  assert.equal(parseMoney('0.01'), 1n);
  assert.equal(parseMoney(' 2500.10 '), 250010n);
});

test('rejects invalid amounts', () => {
  for (const bad of ['', '-1', '1.001', '1e3', 'abc', '.5', '1,00']) {
    assert.equal(parseMoney(bad), null, bad);
  }
});

test('no float artifacts: 0.10 + 0.20 is exactly 0.30', () => {
  assert.equal(formatMoney(parseMoney('0.10')! + parseMoney('0.20')!), '0.30');
});

test('round-trips signed DB values', () => {
  assert.equal(formatMoney(parseDbMoney('-19.89')), '-19.89');
  assert.equal(formatMoney(parseDbMoney('0')), '0.00');
});
