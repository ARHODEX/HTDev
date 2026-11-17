# Admin V2 — Wave 4 Checkpoint

**Branch:** `feat/admin-v2-wave-4-instructor-operations`  
**Worktree:** `/Users/dn/Desktop/htdev-admin-v2-wave-4-instructors`  
**Base:** Wave 3 `4ea933b` (`feat/admin-v2-wave-3-commerce-finance`)  
**Isolated test DB:** `zharfa_wave3_test` (reused; disposable fixtures only)

## Delivered

| Area | Status |
|------|--------|
| Premium Instructor Directory (`/admin/instructors`) | PASS — server pagination, search, status, sort, wallet summary, pending review count |
| Instructor Workspace (`/admin/instructors/[id]`) | PASS — tabs: identity, courses, reviews, finance, withdrawals, ledger |
| Review Queue (`/admin/instructor-sessions`) | PASS — pagination, filters, verified status counts |
| Review Studio (`/admin/instructor-sessions/[id]`) | PASS — metadata, safe media unavailable state, claim/approve/reject + confirm |
| Review concurrency | PASS — conditional `updateMany` + ConflictException |
| Finance/withdrawal links | PASS — workspace ↔ `/admin/settlements`; MANUAL labeling preserved |
| Course–instructor assign | PASS — existing upsert; covered in integration test |
| RBAC | Not introduced (OWNER only) |

## Validation

```
API tsc (after prisma generate): PASS
Web typecheck: PASS
Web production build: PASS
vitest instructor-ops.wave4 + finance unit specs: 17/17 PASS on zharfa_wave3_test
```

### Live QA ports (Wave 4 source)

| Role | Port | Source |
|------|------|--------|
| API | 4014 | wave-4 worktree → `zharfa_wave3_test` |
| Web | 3014 | wave-4 worktree → API 4014 |

Authenticated HTML capture (OWNER session cookie against 3014): instructors, workspace, review queue, review studio, settlements — all HTTP 200 with Premium Control markers.

### Screenshots

**CONDITIONAL / NO-GO for pixel screenshots:** IDE browser cannot set HttpOnly `zharfa_session` via `document.cookie` / CDP `Network.setCookie` (denied). Authenticated route HTML verified via cookie-bearing curl instead. Do not treat visual screenshot pack as complete.

## Functional parity

- Create instructor form retained on directory page
- Withdrawal approve/reject/mark-paid actions retained on workspace
- Existing claim/review APIs preserved; queue/detail extended compatibly
- Course editor assignment path unchanged
- No private media paths / signed URLs in review payload

## Remaining

1. Pixel screenshots at 1440/1280/768/390 after a manual OWNER cookie/login in browser
2. Optional dedicated `zharfa_wave4_test` DB clone (currently reusing wave3_test safely)
3. Secure in-studio VOD preview only if OWNER playback session is wired without exposing credentials

## GO / NO-GO

**GO for next wave** with caveat: visual screenshot pack incomplete; functional + API + build gates passed.
