# FundForge Completion TODO

- [x] Inspect repo for Prisma/Supabase usage and mismatches
- [x] Implement Supabase-based DB schema + RLS scaffold (migration.sql)
- [ ] Implement Supabase-based persistence layer (auth + RBAC + app data)
- [ ] Remove Prisma/Postgres dependency paths (or fully migrate queries/resolvers)

- [ ] Replace mock logic in GraphQL resolvers (analytics/verification queue, document verification mock metadata)
- [ ] Ensure GraphQL schema matches all required operations (queries/mutations/subscriptions)
- [ ] Implement missing API routes (auth callbacks, file upload, ws if needed)
- [ ] Implement real-time chat features (read receipts, typing indicators, online status, file sharing)
- [ ] Implement matching/readiness/eligibility/scam engines as real persisted workflows
- [ ] Complete UI pages + components and wire to GraphQL hooks
- [ ] Enforce single admin access via ADMIN_EMAIL gate
- [ ] Add missing models/relations and DB constraints in Supabase schema
- [ ] Run typecheck/build and fix all issues
- [ ] Run lint
