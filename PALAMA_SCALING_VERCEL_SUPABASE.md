# Palama scaling on Vercel and Supabase

This plan uses Vercel for the Next.js site, serverless API routes, and static CDN; Supabase remains the shared identity and Postgres layer. It separates improvements already in the code from settings that require the Supabase/Vercel project owner.

## Applied in the application

- API gateway and agent limits now call an atomic Supabase RPC. Requests from separate Vercel workers and regions share the same counters. Until the SQL migration is installed, the app falls back to per-worker limits and emits one warning in server logs.
- The voice advisory's paid daily-grant cap is now checked through the same shared counter, instead of a per-worker in-memory counter.
- IP-based limits prefer the proxy-provided `x-real-ip` and use the rightmost forwarded address as a fallback, avoiding the easily spoofed leftmost forwarded value.
- The migration adds user/time indexes for the usage queries and waitlist lookup, only when those existing tables and columns are present.
- Existing per-user weekly budget reservations already use Supabase Postgres row locking. This is the account-wide concurrency control for Palama Browser and Co-Worker.
- Static images and videos already carry long-lived CDN cache headers; private authenticated responses remain `no-store`.
- The website API already separates into a Vercel Next.js frontend and the separately deployed Palama Gateway. The gateway is the model-provider boundary.

## Supabase setup

1. Open the Palama Supabase project, then **SQL Editor → New query**.
2. Run [`PALAMA_SCALING_SUPABASE.sql`](./PALAMA_SCALING_SUPABASE.sql).
3. Confirm the migration succeeds. The service role is the only role allowed to call the rate-limit RPC; the bucket table stores hashed keys and has RLS enabled.
4. If `pg_cron` is enabled in the project, run the optional cleanup query at the bottom of the SQL file once. Otherwise expired rows are harmless but should be removed periodically by an operator.

The Vercel server environment must already contain `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The service key is server-only; never prefix it with `NEXT_PUBLIC_` or put it in browser code. After running the migration, redeploy the Vercel project so the new limiter calls take effect everywhere.

## Vercel and Supabase project settings

- **Region:** set Vercel Functions to the same region as the Supabase primary database, or the nearest region available in both accounts. Do not pick a region from code until the Supabase project's actual region is checked; mismatched regions increase latency on every authenticated/database call.
- **Serverless database access:** this app uses Supabase's HTTPS client rather than holding raw Postgres connections, which avoids a connection-per-function surge. If a future service uses direct Postgres connections, use Supabase's transaction pooler.
- **CDN:** leave marketing assets cacheable at Vercel's edge. Keep user data, quota, auth, and agent results private and uncached. Never add shared CDN caching to authenticated API responses.
- **Capacity:** Vercel scales route instances horizontally within the project's plan/concurrency limits. Watch function duration, concurrency, bandwidth, and Supabase compute/connection limits in both dashboards before increasing traffic or quotas.

## The 15 scaling ideas and their current fit

| Area | Palama implementation/status |
|---|---|
| Load balancing | Vercel routes requests to its function fleet; no self-managed load balancer needed. |
| CDN | Vercel Edge CDN serves static assets; public assets have cache headers. |
| Caching | Static assets and desktop configuration are cached briefly; private/authenticated data stays uncached. |
| Rate limiting | Shared atomic Supabase counters for user, IP, gateway, and voice daily caps after migration. |
| Horizontal scaling | Vercel functions plus Supabase hosted Postgres; depends on plan capacity. |
| Indexing | Added conditional usage and waitlist indexes; add more only from slow-query evidence. |
| Replication | Supabase manages primary durability/backups by plan. Read replicas are a later opt-in for read-heavy traffic and require explicit routing. |
| Sharding | Not appropriate yet. A single indexed Supabase project is simpler; shard only when measured database limits require it. |
| Consistent hashing | Not needed while Vercel and Supabase manage routing/storage. |
| Eventual consistency | Public desktop configuration is cached briefly; billing and budget reservations stay authoritative on the primary database. |
| Message queues | Long-running model/video/agent jobs still need a durable queue and worker. Do not emulate one with Vercel in-memory state; adopt Supabase Queues/pgmq or a dedicated worker when jobs must survive function timeouts. |
| Idempotency | Budget settlement is idempotent by reservation ID; client retries currently create a fresh reservation, so write-side request idempotency remains future work. |
| Microservices | Website/API and Palama Gateway are already separate deployment boundaries. |
| Circuit breakers | Upstream calls have timeouts and bounded errors; a distributed circuit breaker is not added without a persistent provider-health policy. |
| Observability | Vercel runtime logs and gateway `Server-Timing` are available. Add alerts from actual production latency/error baselines in Vercel and Supabase. |

## Rollout order

1. Apply the Supabase SQL migration.
2. Redeploy the Vercel website.
3. Confirm `consume_rate_limit_bucket` succeeds in Supabase logs and that rate-limit fallback warnings stop appearing in Vercel logs.
4. Set the Vercel function region to match the Supabase primary region.
5. Use Vercel and Supabase dashboards to establish latency, 5xx, function concurrency, database CPU, and connection baselines before adding replicas, queues, or sharding.
