-- Speeds up the transaction list's `?search=...` filter, which Prisma
-- compiles to `description ILIKE '%term%'`. Without trigrams that's a
-- sequential scan on every list call (CWE-400 DoS surface as the table
-- grows). pg_trgm + GIN turns it into an index lookup with selective
-- pruning, so search latency stays roughly flat at 1M+ rows.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "Transaction_description_trgm_idx"
  ON "Transaction" USING GIN ("description" gin_trgm_ops);
