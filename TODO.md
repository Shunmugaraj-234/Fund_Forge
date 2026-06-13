# FundForge Completion TODO

- [x] Inspect repo for Prisma/Supabase usage and mismatches
- [x] Implement Supabase-based DB schema + RLS scaffold (migration.sql)
- [x] Implement Supabase-based persistence layer (auth + RBAC + app data)
- [x] Remove Prisma/Postgres dependency paths (or fully migrate queries/resolvers)
- [x] Replace mock logic in GraphQL resolvers (analytics/verification queue, document verification mock metadata)
- [x] Ensure GraphQL schema matches all required operations (queries/mutations/subscriptions)
- [x] Implement missing API routes (auth callbacks, file upload, ws if needed)
- [x] Implement real-time chat features (read receipts, typing indicators, online status, file sharing)
- [x] Implement matching/readiness/eligibility/scam engines as real persisted workflows
- [x] Complete UI pages + components and wire to GraphQL hooks
- [x] Enforce single admin access via ADMIN_EMAIL gate
- [x] Add missing models/relations and DB constraints in Supabase schema
- [x] Run typecheck/build and fix all issues
- [x] Run lint
