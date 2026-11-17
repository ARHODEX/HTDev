# DX VOD — Phase 6 Security Remediation Report

**Date:** 2026-11-16  
**Status:** Awaiting OWNER re-approval. **Phase 7 not started.**  
**Scope:** Remediate critical asset gate + paid-order binding verification + rate-limit honesty + IP HMAC.  
**Constraints honored:** Dev only; no Production migrate/deploy; no DB reset; no historical migration edits; no media/key delivery; SpotPlayer/progressive preserved.

---

## Verdict

Critical student acceptance of `READY_FOR_REVIEW` is **fixed**. Students require `APPROVED` or `PUBLISHED` assets. OWNER/INSTRUCTOR review modes are explicitly scoped and do not become student entitlements. Paid orders are bound to **authenticated user + exact course + PAID**. Rate limiting for VOD buckets fails closed in production without Redis. IP fingerprints use keyed HMAC.

---

## 1. Authorization matrix (exact)

| Actor | Asset statuses allowed | Extra gates |
|-------|------------------------|-------------|
| **STUDENT** | `APPROVED`, `PUBLISHED` only | Course `PUBLISHED`; lesson `PUBLISHED`; FREE→enrollment; PAID→own PAID order for **that** course; SpotPlayer-protected full lesson → deny DX |
| **OWNER** | `READY_FOR_REVIEW`, `APPROVED`, `PUBLISHED` | Explicit `accessMode: owner_review` — not student entitlement |
| **INSTRUCTOR** | same as OWNER review set | Active `InstructorProfile` + `CourseInstructor` assignment; `accessMode: instructor_review` |
| **Any** | Deny `UPLOADING`, `UPLOADED`, `PROCESSING`, `PROCESSING_FAILED`, `REJECTED`, `ARCHIVED`, etc. | — |

Student path **never** accepts `READY_FOR_REVIEW`.

---

## 2. Paid-order ownership & course binding

Implementation (`assertStudentEntitled`):

```ts
order.findFirst({ where: { userId, courseId: course.id, status: PAID } })
// then re-check paid.userId === userId && paid.courseId === course.id && status === PAID
```

Evidence (integration):
- Another user’s PAID order does not authorize the requester.
- A PAID order for course A does not authorize course B.
- REFUNDED removes access.

---

## 3. Exact code changes

| File | Change |
|------|--------|
| `vod/entitlement/vod-entitlement.service.ts` | Role-aware asset gate; student deny READY_FOR_REVIEW; owner/instructor review modes; paid bind re-check |
| `vod/entitlement/vod-entitlement.service.spec.ts` | Unit matrix updated |
| `vod/session/playback-session.crypto.ts` | IP → HMAC-SHA256 with `VOD_SESSION_IP_HMAC_SECRET` |
| `vod/session/playback-session.crypto.spec.ts` | Secret rotation changes digest |
| `vod/session/playback-session.service.ts` | Return `concurrentSessionLimit`, `revokedOldestSessions`, Persian note when oldest revoked |
| `vod/session/playback-session.integration.spec.ts` | Student READY_FOR_REVIEW deny; paid order ownership negatives; assets APPROVED for students |
| `identity/rate-limit.stub.ts` | `vod_*` buckets in production: Redis required; fail closed if missing/error (no silent memory) |
| `docs/security/DX_VOD_PHASE6_REMEDIATION_REPORT.md` | This report |

No new Prisma migration in this remediation (schema unchanged).

---

## 4. Concurrent sessions (unchanged policy, documented)

| Item | Value |
|------|--------|
| Limit source | `VideoSecuritySetting.maxConcurrentSessions` (default **2**) |
| At cap | Revoke **oldest** ACTIVE session(s), then create new |
| User informed | Response fields `concurrentSessionLimit`, `revokedOldestSessions`, and `note` when revocation occurred |
| OWNER change | Update singleton `VideoSecuritySetting` row `default` (admin surface for this field may be Phase later; DB is source of truth) |
| Race | `pg_advisory_xact_lock` per user — integration test with `max=1` → exactly 1 ACTIVE |

---

## 5. Rate-limit implementation & limitations

| Mode | Behavior |
|------|----------|
| Redis ready | Shared counter (`zharfa:rl:{bucket}:{ip}`), window `AUTH_RATE_WINDOW_MS` (default 60s), limit `AUTH_RATE_LIMIT` (default 30) |
| Dev / non-`vod_*` without Redis | Process-local **in-memory** Map — **not multi-instance safe** |
| Production + `vod_*` without Redis or Redis error | **Fail closed** (`503`) — does **not** claim multi-instance protection |

Buckets: `vod_session_create`, `vod_session_validate`.

---

## 6. IP fingerprinting design

- Algorithm: HMAC-SHA256 over `vod-ip-v1:{ip}`
- Secret: `VOD_SESSION_IP_HMAC_SECRET` (required in production)
- Stored field: `PlaybackSession.ipHash` only — **no raw IP**
- Rotation: changing secret invalidates correlation of old fingerprints (by design)

---

## 7. Tests (exact counts)

| Suite | Result |
|-------|--------|
| `@zharfa/api` vitest | **184 passed** / 47 files |
| `@zharfa/api` typecheck | OK |
| DB integration (`playback-session.integration.spec.ts`) | **9 tests** including student READY_FOR_REVIEW deny, OWNER review allow, paid order user/course negatives, concurrent race |

---

## 8. Confirmations

- No Phase 7 work (no media/key delivery endpoints).
- No Production migration/deployment/DNS.
- No raw/wrapped key exposure.
- SpotPlayer + legacy progressive untouched.
- AES-128 still encryption, not DRM.

---

## 9. Gate

**STOP.** Request OWNER re-approval of Phase 6 before any Phase 7 authorization.
