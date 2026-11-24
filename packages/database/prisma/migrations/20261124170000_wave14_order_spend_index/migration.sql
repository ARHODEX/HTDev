-- Wave 14: support PAID spend aggregation / customer spend-sort without full table scan.
-- Additive only. Justified by listCustomers groupBy + spend ORDER BY patterns.

CREATE INDEX IF NOT EXISTS "Order_status_userId_idx" ON "Order"("status", "userId");
