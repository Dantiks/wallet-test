---
name: wallet
description: Wallet domain conventions: amounts, balance checks, locking and caching. Use when implementing deposit, withdrawal or transfer mutations, computing balance or available, or touching anything that reads or writes money.
---

# Wallet

## Amounts

- Database: `DECIMAL(19, 2)`. Service: `bigint` cents (`src/wallet/money.ts`).
  GraphQL: `Money` scalar, a decimal string. Never `number`/`Float` for money.

## Mutations

- Every deposit, withdrawal and transfer runs in one Prisma interactive
  transaction: `SELECT ... FOR UPDATE` on the involved account rows ordered by
  id, re-check `available` under the lock, insert the row.
- Locks live in PostgreSQL, not in the process: there are several replicas and
  nginx does round-robin without stickiness.
- Optional `idempotencyKey` (unique index) makes retries safe.

## Caching

- No in-process balance cache: it would be stale on the other replica.
  Batching per request is done with DataLoader.
