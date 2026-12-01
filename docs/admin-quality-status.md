# Admin quality status

Updated after the acceptance run on 2026-12-01. This is evidence, not a deployment approval.

## Translation

`node scripts/check-admin-ui-copy.mjs` exited 0.

- Admin TypeScript/TSX files still containing Persian: 0
- Catalog problems: 0
- `messages/copy`: 1369 Persian keys and 1369 English keys, none missing, none extra
- Placeholder tokens match between the two files
- No empty English value, no English value still containing Persian, no `TODO`/`TBD` marker
- 1367 `copy(locale, "…")` calls resolve to a catalog key. Two catalog keys are unused. None of the calls point at a missing key

A full manual reading of all 1369 English sentences in the browser was not done.

## Commands that finished

| Command | Result |
|---|---|
| `pnpm typecheck` | PASS. 9/9 tasks. Re-run after `getLocale` on server pages also passed. |
| `pnpm --filter @zharfa/admin exec eslint . --quiet` | PASS. 0 errors. |
| Admin ESLint JSON tally | 0 errors, 1123 warnings across 31 files. |
| `pnpm --filter @zharfa/api lint` | PASS. |
| `pnpm --filter @zharfa/worker lint` | PASS. |
| `pnpm lint` | FAIL. `@zharfa/web` ESLint config throws `Unexpected top-level property "name"` from `eslint-config-next`. |
| `pnpm test` with `DATABASE_URL` → `zharfa_test` and Redis DB `/1` | API stopped the script. 1126 passed, 90 skipped, 1 file failed to load. |
| `@zharfa/worker test` with the same isolated URLs | PASS. 20/20. |
| `@zharfa/web test` with the same isolated URLs | PASS. 280/280. |
| `e2e/admin-operations.spec.ts` Chromium + mobile | PASS. 16/16 on the final run. |
| `e2e/education.spec.ts` Chromium + mobile | 64 passed, 2 failed in the full run. The 2 mobile failures passed when run alone. |
| `pnpm build` | PASS. 6/6 tasks, 1m 9s. |

## Not claimed

- Pixel-perfect Figma match
- A single uninterrupted 66/66 education run
- Monorepo lint
- The security checkout suite that refuses every database except `zharfa_wave_a_test`
- A retained screenshot archive (`test-results` currently has only `.last-run.json`)
- Production deployment
