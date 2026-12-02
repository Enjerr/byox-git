# `byox-git` Agent Skill
1. Read `FEATURE_MAP.md` & `feature-map.json` before modifying VCS internals.
2. Strict layer isolation: `src/core/` is pure (only `node:crypto`, `node:zlib`, `src/core/`); `src/adapters/` implements `ObjectStorage` (`memory-store.ts`, `fs-store.ts`); `src/ui/` never imports `src/cli/`.
3. Zero comments in `src/**/*.ts`. No `useEffect`, no explicit `any`, no `eval`, no secrets.
4. Run `node --test tests/*.test.ts` and `node scripts/run-guardrails.ts` before completing any change.
