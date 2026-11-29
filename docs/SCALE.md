# Scale readiness (Tilsy Shop OS)

Target load discussed: ~1000 businesses × 1000–2000 products with photos.

## What we hardened in code

- **Product list**: Inventory uses server pagination (`paginate=1`, page size 48) + search `q`. Sell uses `lean=1` + `noImages=1` so till open does not hydrate thousands of image URLs.
- **Indexes**: `Product(businessId, active[, name])`, `Customer(businessId, balance)`, `Sale(businessId, paymentMethod, createdAt)`, `CreditNote` follow-up indexes.
- **Photos**: New uploads go under `/uploads/products/{businessId}/…`. Production upload reads require auth and block cross-tenant folder access. Client still compresses to JPEG ≤1600px before upload (5 MB server cap).
- **Platform directory**: Paginated business list; last-sale lookup is per-row on the page (not a global recent-sales slice that missed quiet tenants).

## Honest limit: SQLite + single Railway volume

SQLite on one disk volume **cannot reliably serve 1000 heavy concurrent tenants** in production:

- One writer at a time; write spikes (sales + stock + credit) serialize.
- Volume IOPS and DB file size become the bottleneck long before CPU does.
- Product photos on local disk do not scale across multiple app replicas.
- Backups / point-in-time recovery are weaker than managed Postgres.

**Next step when approaching that load:** switch with `npm run db:use-postgres`, point `DATABASE_URL` at managed Postgres (Railway/Neon/etc.), put photos on object storage (S3/R2), and run multiple API replicas behind the load balancer.

Until then, the code changes above keep a few hundred shops with large catalogues usable on the current stack.
