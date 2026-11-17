# DX VOD — Phase 5 report (HLS AES-128 Encryption & Key Management)

**Date:** 2026-11-16  
**Authorized scope:** HLS AES-128 segment encryption + secure key management integrated into the processing pipeline.  
**Out of scope (not done):** Playback auth/sessions, student key delivery, secure delivery/nginx, player/UI, legacy lesson migration, `activeVideoAssetId` / `playbackProvider` activation, production migrate/deploy/DNS.

---

## Verdict

Phase 5 is **complete for the authorized scope**. Processing now produces **AES-128 encrypted** HLS packages in the private package root, with raw keys only under `VIDEO_KEY_ROOT` and wrapped metadata in `VideoContentKey`. Job/API DTOs stay `playable: false`. **This is encryption, not DRM** — a client that obtains the content key can decrypt media. **Do not start Phase 6 until OWNER accepts this report.**

---

## 1. Architecture & key lifecycle

```
processVideoTranscode
  → ffprobe validate master
  → allocate version N = max(version)+1
  → generateContentKeyMaterial()  // 16-byte key + 16-byte IV + keyId
  → putFile("key", assets/{assetId}/v{N}/{keyId}.aes128)   // VIDEO_KEY_ROOT
  → ffmpeg HLS with -hls_key_info_file
       URI = urn:zharfa:vod-key:{keyId}   // non-HTTP, deny-by-default
  → putFile("package", …/v{N}/hls/…)      // VIDEO_PACKAGE_ROOT only
  → DB transaction:
       VideoAssetVersion(N)
       VideoContentKey(wrappedKey AES-GCM, keyId, versionId)
       VideoRendition(MASTER + HLS_VARIANT)
       job SUCCEEDED, asset READY_FOR_REVIEW
  on failure/cancel after writes:
       delete package objects written + key object
       never SUCCEEDED / never READY_FOR_REVIEW for that attempt
```

### Isolation boundary
**One content key per asset version** (new process → new version → new key). Prior versions keep their own keys for archival packages; the latest version number is the current package. This is the rotation model: **rotate by versioning**, not by mutating an in-place key.

### Storage separation
| Root | Contents |
|------|----------|
| `master` | Original upload |
| `package` | Encrypted `.m3u8` + `.ts` only |
| `key` | Raw 16-byte AES key file (`.aes128`) |

Keys are **never** stored under package/public/`/media`.

### DB field
`VideoContentKey.wrappedKey` = AES-256-GCM wrap of `{k, iv}` hex JSON (same pattern as SpotPlayer secrets). **Plaintext key never in DB.** `keyId` is an opaque id, not key material.

### Playlist reference
`#EXT-X-KEY:METHOD=AES-128,URI="urn:zharfa:vod-key:{keyId}",IV=0x…`  
URN is **not** an HTTP endpoint. Phase 5 does **not** serve keys. Phase 6+ may authorize delivery by `keyId`.

---

## 2. Exact encryption method & limitations

| Item | Value |
|------|--------|
| Method | HLS **AES-128** (CBC) via ffmpeg `-hls_key_info_file` |
| Key | 16 bytes `crypto.randomBytes` |
| IV | 16 bytes `crypto.randomBytes` (constant IV for the VOD package) |
| DRM? | **No.** Not Widevine / FairPlay / PlayReady |
| Limitation | Any party with the content key + segments can decrypt offline |
| Student access | **None** in this phase (`playable: false`) |

---

## 3. Schema changes

**No new migration.** Used existing Phase 2 models:
- `VideoContentKey` (`wrappedKey`, `keyId`, `versionId`, `algorithm=HLS-AES-128`)
- `VideoAssetVersion` / `VideoRendition`

Migration history note (`MIGRATION_HISTORY_DEV_NOTE.md`) still applies before any Production migrate — Phase 5 did not touch `_prisma_migrations`.

---

## 4. Changed files

**Worker**
- `video-transcode/content-key.ts` (+ `.spec.ts`)
- `video-transcode/ffmpeg-hls.ts` — `buildAes128Hls` (replaces unencrypted pipeline path)
- `video-transcode/process-video-transcode.ts` — encrypt + key store + incomplete cleanup
- `video-transcode/ffmpeg-pipeline.spec.ts`, `cleanup-incomplete.spec.ts`

**API**
- `vod/processing/video-processing.service.ts` — `encryption: "HLS-AES-128"`, `playable: false`
- `vod/processing/video-processing.leak.spec.ts`

**Docs**
- `docs/security/DX_VOD_PHASE5_REPORT.md`

---

## 5. Tests (exact counts)

| Package | Result |
|---------|--------|
| `@zharfa/worker` vitest | **17 passed** / 5 files |
| `@zharfa/worker` typecheck | OK |
| `@zharfa/api` vitest | **163 passed** / 43 files |
| `@zharfa/api` typecheck | OK |

Coverage includes:
- Key randomness / uniqueness
- Key vs package root separation
- No key leakage in job DTO
- HLS `METHOD=AES-128` + URN metadata (no `http`/`/media` URI)
- Decrypt of generated segment → MPEG-TS sync
- Incomplete key/package cleanup
- Asset/version key path isolation
- MinIO fail-closed
- Concurrent job / skip guards (prior)

---

## 6. Evidence: keys not via public paths

1. Playlist URI is `urn:zharfa:vod-key:…` — asserted in ffmpeg pipeline tests (rejects `http` and `/media/`).
2. Raw key only under `VIDEO_KEY_ROOT` via `ObjectStorageAdapter` root `"key"`.
3. Ingested package keys are under `…/hls/…` and must not end with `.aes128`.
4. Public job DTO JSON must not contain `wrappedKey`, key URN, or `.aes128` paths.
5. No static file route or Nest endpoint serves content keys in Phase 5.
6. Temp `enc.key` / work dirs deleted in `finally`; ffmpeg error strings redact key paths.

---

## 7. Failure / retry / cancel / cleanup

| Event | Behavior |
|-------|----------|
| Fail after key put / partial package | Delete written package objects + key object; asset `PROCESSING_FAILED`; job `FAILED`; **no** new version / content-key row |
| Cancel mid-run | Same cleanup; asset restored toward `UPLOADED`; job `CANCELED` |
| Retry | New `VideoProcessingJob` + new version number + **new** key; prior complete versions untouched |
| Stale output | Only committed version rows count; cleaned incomplete prefixes never become “latest valid” |
| Concurrent RUNNING | Second job fails with `CONCURRENT_JOB_BLOCKED` without flipping asset if other run continues |

---

## 8. Remaining risks

1. **Not DRM** — key compromise = offline decrypt of that version’s segments.
2. **No student key delivery / playback auth** — encrypted package is still not safely streamable to users.
3. **Wrapped key KEK** derives from `SESSION_SECRET` / `VOD_CONTENT_KEY_SECRET` — protect like other app secrets.
4. **Worker local key file** exists briefly on disk during ffmpeg — temp dir must stay private; cleared in `finally`.
5. **Upload still memory-buffered** (Phase 3 carry-over) — pre-Production streaming still required.
6. **OWNER `/media` progressive** remains a separate cleartext path.
7. **No AV malware scan** on masters.
8. **Production** migrate/deploy still unauthorized; review `MIGRATION_HISTORY_DEV_NOTE.md` before any prod plan.

---

## 9. Gate to Phase 6

**STOP.** Phase 6 (playback authorization / sessions / key delivery to entitled clients) requires separate OWNER approval.
