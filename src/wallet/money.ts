/**
 * Money is handled as an integer number of cents (bigint) inside the app and
 * as a decimal string ("1234.50") at the edges (GraphQL, SQL). No floats.
 */

const MONEY_RE = /^(\d{1,17})(?:\.(\d{1,2}))?$/;

export function parseMoney(value: string): bigint | null {
  const m = MONEY_RE.exec(value.trim());
  if (!m) return null;
  const whole = BigInt(m[1]);
  const frac = BigInt((m[2] ?? '').padEnd(2, '0'));
  return whole * 100n + frac;
}

/** Parses a NUMERIC rendered by Postgres as text, sign allowed. */
export function parseDbMoney(value: string): bigint {
  const negative = value.startsWith('-');
  const cents = parseMoney(negative ? value.slice(1) : value);
  if (cents === null)
    throw new Error(`Unexpected money value from DB: ${value}`);
  return negative ? -cents : cents;
}

export function formatMoney(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}
