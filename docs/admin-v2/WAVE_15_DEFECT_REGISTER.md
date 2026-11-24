# Wave 15 Defect Register

| ID | Sev | Status | Finding | Fix / disposition |
| --- | --- | --- | --- | --- |
| W15-P1-01 | P1 | **FIXED** | `REDIS_URL` path `/db` ignored by BullMQ connection helpers → worker consumed shared Redis DB0 jobs from other waves | `parseRedisConnection` in `@zharfa/config`; wired into worker + API queues |
| W15-P1-02 | P1 | **FIXED** | `NODE_ENV=production` without SMS blocked OTP for local staging rehearsal | DEV OTP allowed only when `ALLOW_INSECURE_HTTP=true` and SMS unset |
| W15-P2-01 | P2 | OPEN | `next start` incompatible with `output: "standalone"` | Documented; RC uses standalone `server.js` |
| W15-P2-02 | P2 | OPEN | Authenticated visual browser gate (Wave 13 carryover) | Manual package in `WAVE_15_MANUAL_VISUAL.md`; Gate E OPEN |
| W15-P2-03 | P2 | INFO | Smoke initially used `/admin/analytics` (404); correct path `/admin/analytics/dashboard` | Script corrected |
| W15-P3-01 | P3 | INFO | Wave 14 SQL load showed c=8 < c=4 | HTTP load on Wave 15: c=8 **>** c=4 (415→548 ops/s); prior result was SQL contention, not HTTP scalability |

No P0 unresolved after fixes.
