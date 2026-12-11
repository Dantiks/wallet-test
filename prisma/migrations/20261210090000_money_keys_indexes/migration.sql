-- Money: exact decimal instead of DOUBLE PRECISION.
-- The seed values have at most two decimals, so rounding loses nothing.
ALTER TABLE "transactions"
  ALTER COLUMN "amount" TYPE DECIMAL(19, 2) USING round("amount"::numeric, 2);
ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_amount_positive" CHECK ("amount" > 0);

-- Idempotency key for safe retries of mutations.
ALTER TABLE "transactions" ADD COLUMN "idempotency_key" TEXT;
CREATE UNIQUE INDEX "transactions_idempotency_key_key" ON "transactions"("idempotency_key");

-- Indexes for the read path (lookups by name, accounts by user, legs by account, children by parent).
CREATE INDEX "users_name_idx" ON "users"("name");
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");
CREATE INDEX "transactions_account_from_idx" ON "transactions"("account_from");
CREATE INDEX "transactions_account_to_idx" ON "transactions"("account_to");
CREATE INDEX "transactions_parent_id_idx" ON "transactions"("parent_id");

-- The seed inserted explicit ids, so the SERIAL sequences still start at 1:
-- the first INSERT would fail with a duplicate key. Move them past the seed.
SELECT setval(pg_get_serial_sequence('"users"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "users"));
SELECT setval(pg_get_serial_sequence('"accounts"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "accounts"));
SELECT setval(pg_get_serial_sequence('"transactions"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "transactions"));
