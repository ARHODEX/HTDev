# Wave 2 Hardening & Release Checkpoint

Date: 2026-11-18  
Worktree: `/Users/dn/Desktop/htdev-admin-v2-wave-1`  
Branch: `feat/admin-v2-wave-1`  
Wave 1 SHA: `8cf03fe52d2ecc0ead3ace9efed1afe56069e921`

## 1. Verification results

| Area | Result |
| --- | --- |
| Course list + filters/sort/pagination | **PASS** (isolated DB integration + prior OWNER browser QA) |
| Quick-view drawer (Escape, focus, policy hint) | **PASS** (hardened) |
| Course create/update/delete + curriculum/lesson | **PASS** on `zharfa_wave2_test` only |
| Pricing validation FREE/PAID | **PASS** |
| Typecheck web + API | **PASS** |
| Production web build | **PASS** (exit 0; run with Next dev stopped) |
| Shared `zharfa` mutation tests | **NOT RUN** (shared local DB with primary checkout) |

## 2. Database isolation

| Target | Host | Database | Status |
| --- | --- | --- | --- |
| Worktree / primary `.env` | `127.0.0.1` | `zharfa` | Local, **shared** between checkouts — not Production |
| Disposable test | `127.0.0.1` | `zharfa_wave2_test` | **Isolated**; schema via `prisma db push` |
| Credentials file | `.env.wave2-test.local` | — | Gitignored (`.env.*.local`); **do not commit** |

Production credentials were not copied. No write tests ran against shared `zharfa`.

## 3. CRUD tested (isolated DB)

- Invalid: FREE + price>0 → `BadRequestException`
- Invalid: PAID + price=0 → `BadRequestException`
- Create FREE / PAID / FREE disposable courses
- List: `q`, `publicationStatus`, `offerKind`, `sortBy`/`sortDir`, pagination pageSize=2
- Update: title, price, publication, SEO — verified via Prisma read-back
- Curriculum module + lesson create — verified via Prisma
- Delete course without orders — verified absence

Instructor assignment via `CourseInstructor` relation was not fully exercised in this integration file (name field + list filter covered). OWNER UI assignment path remains the existing editor.

## 4. Playback policy assessment

**Business intent:** FREE → DX VOD; PAID (and PRE_SALE) → SpotPlayer.

| Layer | Enforcement |
| --- | --- |
| Admin UI labels / workspace note | Displayed; COMING_SOON shows `—` (not SpotPlayer) after hardening |
| `assertCoursePricing` | Enforces price ↔ offerKind only |
| `Lesson.playbackProvider` | Independent; legacy `SITE_PROGRESSIVE` retained |
| Runtime authz / VOD / SpotPlayer | Existing catalog/VOD services; **not** auto-rewritten on course offer change |

**Migration impact:** Do not silently rewrite existing lesson providers when offerKind changes. Future wave must inventory progressive vs SpotPlayer vs DX_VOD per course before cutover.

## 5. Premium UI findings

- Consistent with Wave 1 Control tokens / shell
- RTL table + filter bar OK at 1440/1280/768/390 (prior captures)
- Drawer: Escape close, initial focus on بستن, body scroll lock added
- Playback column no longer mislabels COMING_SOON as SpotPlayer
- Header account/theme DOM order fixed for physical-left utilities (storefront Disinab)
- Remaining: full focus-trap / aria-hidden on background not implemented (acceptable for Wave 2; track for a11y polish)

## 6. Automated tests

```
dotenv -e .env.wave2-test.local -- vitest run admin-course-list.integration.spec.ts
→ 4 passed

vitest (default DATABASE_URL) same file → 3 skipped + gate pass
pricing / course-state / course-topic-sync → pass
tsc web + api → pass
web build → (recorded at commit time)
```

Classification: no new regressions observed in targeted suites. Integration suite intentionally skips without isolated DB (environmental guard, not failure).

## 7. GO / NO-GO

**GO** for next workstream **on a new branch from the Wave 2 commit**, with constraints:

- Continue using isolated DB for mutating tests
- Do not treat Typecheck/Build alone as production readiness
- Wave A (refund entitlement) remains critical and separate

## Wave A handoff (do not implement here)

Recommended branch: `feat/admin-v2-wave-a-refund-entitlement` from Wave 2 SHA.

Scope checklist:

1. Refund-confirmation semantics (status transitions + who may confirm)
2. Enrollment revocation rules + independent valid access sources
3. PlaybackSession invalidation
4. SpotPlayer provider reconciliation / revoke coordination
5. Financial ledger consistency (no orphan paid access)
6. Idempotency keys for refund/revoke
7. Audit logging for every entitlement change

Keep the refund access vulnerability tracked as critical until Wave A lands.
