# Feature Map — `byox-git`

## Architecture
- `src/core/objects.ts` — Content-addressable blob/tree/commit SHA-256 serialization + zlib compress/decompress.
- `src/core/diff.ts` — LCS line diff generator.
- `src/core/repository.ts` — Pluggable `ObjectStorage` contract + `VcsEngine`.
- `src/adapters/memory-store.ts` & `src/adapters/fs-store.ts` — In-memory and `.byoxgit/` disk adapters.
- `src/ui/server.ts` — Web VCS Explorer (`GET /`, `GET /api/status`, `GET /api/log`, `POST /api/commit`, `GET /api/diff`).
- `src/cli/index.ts` — CLI commands (`init`, `add`, `commit`, `status`, `log`, `branch`, `checkout`, `diff`).

## Verification
`node scripts/run-guardrails.ts && node --test tests/*.test.ts`
