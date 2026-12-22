import { Injectable } from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { formatMoney, parseDbMoney, parseMoney } from './money.js';
import { computeMonthlyStats, MonthlyStatValue } from './stats.js';
import {
  Account,
  AccountTransaction,
  LedgerEntry,
  TxStatus,
  User,
} from './wallet.models.js';

type Db = Prisma.TransactionClient | PrismaService;

export interface AccountBalance {
  balance: bigint;
  available: bigint;
}

interface TxRow {
  id: number;
  accountFromId: number | null;
  accountToId: number | null;
  amount: Prisma.Decimal;
  status: string;
  parentId: number | null;
  createdAt: Date;
  idempotencyKey: string | null;
}

function fail(message: string, code: string): never {
  throw new GraphQLError(message, { extensions: { code } });
}

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------- reads

  /** Exact, case-sensitive match: "Alice" and "alice" are different users. */
  async findUserByName(name: string): Promise<User | null> {
    return this.prisma.user.findFirst({
      where: { name },
      orderBy: { id: 'asc' },
      select: { id: true, name: true },
    });
  }

  async accountsByUserIds(userIds: readonly number[]): Promise<Account[]> {
    return this.prisma.account.findMany({
      where: { userId: { in: [...userIds] } },
      orderBy: { id: 'asc' },
      select: { id: true, userId: true, currency: true },
    });
  }

  /**
   * balance   = COMPLETED incoming - COMPLETED outgoing
   * available = balance - outgoing holds that are still open
   *
   * A HELD transaction is a hold (authorization). It is closed by a child
   * transaction: COMPLETED (capture, possibly for a smaller amount) or FAILED
   * (release). An open outgoing hold reserves money, so it lowers available
   * but not balance. Incoming holds are not money yet: they affect neither.
   * FAILED transactions affect nothing.
   */
  async balancesByAccountIds(
    accountIds: readonly number[],
    db: Db = this.prisma,
  ): Promise<Map<number, AccountBalance>> {
    const ids = [...accountIds];
    const rows = await db.$queryRaw<
      { id: number; balance: string; held: string }[]
    >`
      WITH legs AS (
        SELECT t.account_to AS account_id, t.amount AS delta, t.status, FALSE AS outgoing, t.id
          FROM transactions t WHERE t.account_to = ANY(${ids}::int[])
        UNION ALL
        SELECT t.account_from, -t.amount, t.status, TRUE, t.id
          FROM transactions t WHERE t.account_from = ANY(${ids}::int[])
      ),
      open_holds AS (
        SELECT l.account_id, -l.delta AS amount
          FROM legs l
         WHERE l.outgoing AND l.status = 'HELD'
           AND NOT EXISTS (
             SELECT 1 FROM transactions c
              WHERE c.parent_id = l.id AND c.status IN ('COMPLETED', 'FAILED')
           )
      )
      SELECT a.id,
             (COALESCE((SELECT SUM(l.delta) FROM legs l
                         WHERE l.account_id = a.id AND l.status = 'COMPLETED'), 0))::text AS balance,
             (COALESCE((SELECT SUM(h.amount) FROM open_holds h
                         WHERE h.account_id = a.id), 0))::text AS held
        FROM accounts a
       WHERE a.id = ANY(${ids}::int[])`;

    const result = new Map<number, AccountBalance>();
    for (const row of rows) {
      const balance = parseDbMoney(row.balance);
      result.set(row.id, {
        balance,
        available: balance - parseDbMoney(row.held),
      });
    }
    return result;
  }

  async transactionsByAccountIds(
    accountIds: readonly number[],
  ): Promise<Map<number, AccountTransaction[]>> {
    const ids = [...accountIds];
    const rows: TxRow[] = await this.prisma.transaction.findMany({
      where: {
        OR: [{ accountFromId: { in: ids } }, { accountToId: { in: ids } }],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    const result = new Map<number, AccountTransaction[]>(
      ids.map((id) => [id, []]),
    );
    for (const tx of rows) {
      const cents = parseDbMoney(tx.amount.toFixed(2));
      if (tx.accountToId !== null && result.has(tx.accountToId)) {
        result
          .get(tx.accountToId)!
          .push(this.toAccountTx(tx, cents, tx.accountFromId));
      }
      if (tx.accountFromId !== null && result.has(tx.accountFromId)) {
        result
          .get(tx.accountFromId)!
          .push(this.toAccountTx(tx, -cents, tx.accountToId));
      }
    }
    return result;
  }

  async monthlyStatsByUserIds(
    userIds: readonly number[],
  ): Promise<Map<number, MonthlyStatValue[]>> {
    const ids = [...userIds];
    const rows = await this.prisma.$queryRaw<
      {
        user_id: number;
        amount: string;
        month: string;
        currency: string;
        from_own: boolean;
        to_own: boolean;
        root_from_own: boolean;
        root_to_own: boolean;
        depth: number;
      }[]
    >`
      WITH RECURSIVE
      own AS (
        SELECT id, user_id, currency FROM accounts WHERE user_id = ANY(${ids}::int[])
      ),
      base AS (
        SELECT t.* FROM transactions t
         WHERE t.status = 'COMPLETED'
           AND (t.account_from IN (SELECT id FROM own) OR t.account_to IN (SELECT id FROM own))
      ),
      -- Walk up through COMPLETED parents: each level is a reversal.
      chain AS (
        SELECT b.id, b.parent_id AS next_parent, b.id AS root_id, 0 AS depth FROM base b
        UNION ALL
        SELECT c.id, p.parent_id, p.id, c.depth + 1
          FROM chain c
          JOIN transactions p ON p.id = c.next_parent AND p.status = 'COMPLETED'
         WHERE c.depth < 32
      ),
      roots AS (
        SELECT DISTINCT ON (id) id, root_id, depth FROM chain ORDER BY id, depth DESC
      ),
      users_in AS (SELECT DISTINCT user_id FROM own)
      SELECT u.user_id,
             b.amount::text AS amount,
             to_char(b.created_at AT TIME ZONE 'UTC', 'YYYY-MM') AS month,
             COALESCE(fo.currency, tu.currency) AS currency,
             fo.id IS NOT NULL AS from_own,
             tu.id IS NOT NULL AS to_own,
             rf.id IS NOT NULL AS root_from_own,
             rt.id IS NOT NULL AS root_to_own,
             r.depth
        FROM base b
        JOIN roots r ON r.id = b.id
        JOIN transactions root ON root.id = r.root_id
        CROSS JOIN users_in u
        LEFT JOIN own fo ON fo.id = b.account_from    AND fo.user_id = u.user_id
        LEFT JOIN own tu ON tu.id = b.account_to      AND tu.user_id = u.user_id
        LEFT JOIN own rf ON rf.id = root.account_from AND rf.user_id = u.user_id
        LEFT JOIN own rt ON rt.id = root.account_to   AND rt.user_id = u.user_id
       WHERE fo.id IS NOT NULL OR tu.id IS NOT NULL`;

    const byUser = new Map<number, Parameters<typeof computeMonthlyStats>[0]>(
      ids.map((id) => [id, []]),
    );
    for (const row of rows) {
      byUser.get(row.user_id)?.push({
        amount: parseDbMoney(row.amount),
        month: row.month,
        currency: row.currency,
        fromOwn: row.from_own,
        toOwn: row.to_own,
        rootFromOwn: row.root_from_own,
        rootToOwn: row.root_to_own,
        depth: Number(row.depth),
      });
    }
    return new Map(
      [...byUser].map(([id, list]) => [id, computeMonthlyStats(list)]),
    );
  }

  // ------------------------------------------------------------ mutations

  deposit(
    accountId: number,
    amount: string,
    key?: string,
  ): Promise<LedgerEntry> {
    return this.move({ from: null, to: accountId, amount, key });
  }

  withdraw(
    accountId: number,
    amount: string,
    key?: string,
  ): Promise<LedgerEntry> {
    return this.move({ from: accountId, to: null, amount, key });
  }

  transfer(
    from: number,
    to: number,
    amount: string,
    key?: string,
  ): Promise<LedgerEntry> {
    if (from === to)
      fail('Cannot transfer to the same account', 'BAD_USER_INPUT');
    return this.move({ from, to, amount, key });
  }

  /**
   * All mutations go through one database transaction:
   *   1. lock the involved account rows (SELECT ... FOR UPDATE, ordered by id
   *      so two opposite transfers cannot deadlock),
   *   2. recompute available of the source account under the lock,
   *   3. insert a COMPLETED transaction.
   * The lock lives in PostgreSQL, so it works no matter how many replicas run
   * and which one gets the request.
   */
  private async move(op: {
    from: number | null;
    to: number | null;
    amount: string;
    key?: string;
  }): Promise<LedgerEntry> {
    const cents = parseMoney(op.amount);
    if (cents === null || cents <= 0n)
      fail('Amount must be greater than 0', 'BAD_USER_INPUT');
    if (op.key !== undefined && op.key !== null && op.key.trim() === '')
      fail('Idempotency key must not be empty', 'BAD_USER_INPUT');

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (op.key) {
          const existing = await tx.transaction.findUnique({
            where: { idempotencyKey: op.key },
          });
          if (existing) return this.replay(existing, op, cents);
        }

        const ids = [op.from, op.to]
          .filter((id): id is number => id !== null)
          .sort((a, b) => a - b);
        const locked = await tx.$queryRaw<{ id: number; currency: string }[]>`
          SELECT id, currency FROM accounts WHERE id = ANY(${ids}::int[]) ORDER BY id FOR UPDATE`;
        if (locked.length !== ids.length)
          fail('Account not found', 'NOT_FOUND');
        if (new Set(locked.map((a) => a.currency)).size > 1) {
          fail('Accounts have different currencies', 'BAD_USER_INPUT');
        }

        if (op.from !== null) {
          const balance = (await this.balancesByAccountIds([op.from], tx)).get(
            op.from,
          );
          if (!balance || balance.available < cents)
            fail('Insufficient funds', 'INSUFFICIENT_FUNDS');
        }

        const created = await tx.transaction.create({
          data: {
            accountFromId: op.from,
            accountToId: op.to,
            amount: formatMoney(cents),
            status: 'COMPLETED',
            createdAt: new Date(),
            idempotencyKey: op.key ?? null,
          },
        });
        return this.toLedgerEntry(created);
      });
    } catch (error) {
      // The same key raced in from another request or replica: return the winner.
      if (
        op.key &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.transaction.findUnique({
          where: { idempotencyKey: op.key },
        });
        if (existing) return this.replay(existing, op, cents);
      }
      throw error;
    }
  }

  private replay(
    existing: TxRow,
    op: { from: number | null; to: number | null },
    cents: bigint,
  ): LedgerEntry {
    const same =
      existing.accountFromId === op.from &&
      existing.accountToId === op.to &&
      parseDbMoney(existing.amount.toFixed(2)) === cents;
    if (!same)
      fail(
        'Idempotency key was already used for a different operation',
        'CONFLICT',
      );
    return this.toLedgerEntry(existing);
  }

  private toLedgerEntry(tx: TxRow): LedgerEntry {
    return {
      id: tx.id,
      fromAccountId: tx.accountFromId,
      toAccountId: tx.accountToId,
      amount: tx.amount.toFixed(2),
      status: tx.status as TxStatus,
      createdAt: tx.createdAt,
    };
  }

  private toAccountTx(
    tx: TxRow,
    cents: bigint,
    counterparty: number | null,
  ): AccountTransaction {
    return {
      id: tx.id,
      amount: formatMoney(cents),
      status: tx.status as TxStatus,
      createdAt: tx.createdAt,
      counterpartyAccountId: counterparty,
      parentId: tx.parentId,
    };
  }
}
