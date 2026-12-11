# Decisions

Why this project is built the way it is, in the owner's own words. Each
`<!-- OWNER: ... -->` block is for you to replace with your answer.


## Money type

Chosen: `DECIMAL(19, 2)` in the database, `bigint` cents in the service, `Money` string scalar in GraphQL (prisma/migrations/20261210090000_money_keys_indexes, src/wallet/money.ts, src/wallet/money.scalar.ts)

<!-- OWNER: which type you store and return amounts as, and why; what the
README output would look like with the other option -->


## Primary keys and seed data

Chosen: `SERIAL` ids; sequences moved past the seeded ids with `setval` in a migration (prisma/migrations/20261210090000_money_keys_indexes)

<!-- OWNER: what happens on the first insert after the seed, and how you
handled it -->


## Balance and available

Chosen: balance = COMPLETED in - COMPLETED out; available = balance - open outgoing HELD (no COMPLETED/FAILED child) (src/wallet/wallet.service.ts, `balancesByAccountIds`)

<!-- OWNER: which transactions count towards balance and towards available
(statuses, holds, parent_id), with an example from the data -->


## Monthly stats

Chosen: calendar months in UTC, per currency; own-account transfers skipped; COMPLETED children of COMPLETED parents reverse the root's category (src/wallet/stats.ts, `monthlyStatsByUserIds`)

<!-- OWNER: how months are cut (time zone), what counts as income and
expense (own-account transfers, refunds, chargebacks), and what you do about
accounts in different currencies -->


## Mutations and concurrency

Chosen: one DB transaction per mutation with `SELECT ... FOR UPDATE` on the account rows (ordered by id), balance re-checked under the lock, optional idempotency key with a unique index (src/wallet/wallet.service.ts, `move`)

<!-- OWNER: what stops two concurrent withdrawals or transfers from
overdrawing an account when the app runs in two replicas -->


## Nested data in GraphQL

Chosen: `@ResolveField` resolvers + per-request DataLoaders, one batched query per relation (src/wallet/wallet.resolvers.ts, src/wallet/wallet.loaders.ts)

<!-- OWNER: how user -> accounts -> transactions / monthlyStats are loaded,
and what queries hit the database for the README query (without
transactions) -->


## Database initialization

Chosen: one-off `migrate` compose service runs `prisma migrate deploy`; app replicas start only after it completes successfully (docker-compose.yml)

<!-- OWNER: how and where migrations run, what happens when two replicas
start at the same time, and how you would make them run exactly once -->


## Dockerfile

Chosen: multi-stage build, runtime stage has compiled `dist` + production `node_modules` only, runs as `node` (Dockerfile)

<!-- OWNER: what ends up in the final image and why; its size and start
time -->


## Template conventions

Chosen: misleading conventions in .claude/skills rewritten (wallet, architecture, docker, nestjs, nestjs-graphql, prisma, testing); git-commit and decisions kept

<!-- OWNER: which conventions from .claude/skills you kept, changed or
removed, and why -->


## Transactions in the user query

Chosen: `transactions(statuses: [TransactionStatus!] = [COMPLETED])`, signed amounts (negative = outgoing); `monthlyStats` rows per month and currency with an extra `currency` field (src/wallet/wallet.resolvers.ts, src/wallet/wallet.models.ts)

<!-- OWNER: why the task's query (no status, no currency fields) needs these
defaults, and what the output would look like otherwise -->


## What I delegated

Chosen: _not decided yet_

<!-- OWNER: what you wrote or decided yourself, what you delegated to a
tool, and how you checked the result -->
