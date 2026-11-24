#!/bin/bash
# Wave 15 integrated API smoke (OTP + RBAC + representative admin reads/writes).
# Requires API on :4032 with /tmp/w15-api.log DEV OTP lines and ALLOW_INSECURE_HTTP.
set -euo pipefail
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:$PATH"
API="${W15_API:-http://127.0.0.1:4032}"
LOG="${W15_API_LOG:-/tmp/w15-api.log}"
REPORT=/tmp/w15-smoke-report.jsonl
: > "$REPORT"

login() {
  local phone="$1"
  local out_hdr="$2"
  local i=0 req ch code
  while [ $i -lt 10 ]; do
    req=$(curl -sS -X POST "$API/identity/otp/request" -H 'content-type: application/json' -d "{\"phone\":\"$phone\"}")
    ch=$(printf '%s' "$req" | python3 -c 'import sys,json; d=json.load(sys.stdin); print(d.get("challengeId",""))' 2>/dev/null || true)
    if [ -n "$ch" ]; then break; fi
    sleep 6
    i=$((i+1))
  done
  if [ -z "${ch:-}" ]; then echo "FAIL otp request $phone: $req" >&2; return 1; fi
  sleep 0.5
  code=$(rg -o "DEV OTP → ${phone}\\] [0-9]{6}" "$LOG" | tail -1 | rg -o '[0-9]{6}$' || true)
  if [ -z "${code:-}" ]; then echo "FAIL otp code $phone" >&2; return 1; fi
  curl -sS -D "$out_hdr" -X POST "$API/identity/otp/verify" -H 'content-type: application/json' \
    -d "{\"phone\":\"$phone\",\"code\":\"$code\",\"challengeId\":\"$ch\"}" >/tmp/w15-login-body.json
  awk 'BEGIN{IGNORECASE=1} /^x-session-token:/{print $2}' "$out_hdr" | tr -d '\r'
}

check() {
  local token="$1" path="$2" expect="$3"
  local code
  code=$(curl -sS -o /tmp/w15-body.json -w '%{http_code}' \
    -H "Authorization: Bearer $token" -H "x-session-token: $token" "$API$path")
  printf '{"op":"GET","path":"%s","status":%s,"expect":%s,"ok":%s}\n' \
    "$path" "$code" "$expect" "$([ "$code" = "$expect" ] && echo true || echo false)" >> "$REPORT"
  echo "$path -> $code (expect $expect)"
  [ "$code" = "$expect" ]
}

post_json() {
  local token="$1" path="$2" body="$3" expect="$4"
  local code
  code=$(curl -sS -o /tmp/w15-body.json -w '%{http_code}' \
    -H "Authorization: Bearer $token" -H "x-session-token: $token" \
    -H 'content-type: application/json' -X POST "$API$path" -d "$body")
  printf '{"op":"POST","path":"%s","status":%s,"expect":%s,"ok":%s}\n' \
    "$path" "$code" "$expect" "$([ "$code" = "$expect" ] && echo true || echo false)" >> "$REPORT"
  echo "POST $path -> $code (expect $expect)"
  [ "$code" = "$expect" ]
}

echo "=== HEALTH ==="
curl -sS "$API/health" | tee /tmp/w15-health.json
echo

echo "=== OWNER login (RBAC flag as configured on server) ==="
OT=$(login 09120000000 /tmp/w15-owner-headers.txt)
echo "OWNER_TOKEN_LEN=${#OT}"
check "$OT" /admin/me/permissions 200
check "$OT" /admin/courses 200
check "$OT" /admin/orders 200
check "$OT" /admin/customers 200
check "$OT" /tickets/admin 200 || true
check "$OT" /admin/articles 200 || true
check "$OT" /admin/categories 200 || true
check "$OT" /admin/coupons 200 || true
check "$OT" /admin/paths 200 || true
check "$OT" /admin/staff 200 || true
check "$OT" /admin/roles 200 || true
check "$OT" /admin/settings 200 || true
check "$OT" /admin/security/summary 200 || true
check "$OT" /admin/vod-ops/overview 200 || true
check "$OT" /admin/analytics/dashboard 200 || true

echo "=== Synthetic course create (OWNER) ==="
SLUG="w15-smoke-$(date +%s)"
code=$(curl -sS -o /tmp/w15-body.json -w '%{http_code}' \
  -H "Authorization: Bearer $OT" -H "x-session-token: $OT" \
  -H 'content-type: application/json' -X POST "$API/admin/courses" \
  -d "{\"slug\":\"$SLUG\",\"title\":\"Wave15 Smoke Course\",\"publicationStatus\":\"DRAFT\",\"offerKind\":\"PAID\",\"priceToman\":10000}")
python3 - <<PY >> "$REPORT"
import json
body=open('/tmp/w15-body.json').read()
code=int("$code")
try:
  d=json.loads(body)
  ok = code in (200,201) and bool(d.get("id"))
  print(json.dumps({"op":"course_create","status":code,"id":d.get("id"),"slug":d.get("slug"),"ok":ok}))
except Exception as e:
  print(json.dumps({"op":"course_create","status":code,"ok":False,"err":str(e),"body":body[:200]}))
PY
echo "POST /admin/courses -> $code"

echo "=== FINANCE STAFF ==="
FT=$(login 09120001002 /tmp/w15-fin-headers.txt)
check "$FT" /admin/orders 200 || true
check "$FT" /admin/transactions 200 || true
check "$FT" /admin/articles 403 || true
check "$FT" /admin/settings 403 || true
check "$FT" /admin/staff 403 || true

echo "=== CONTENT STAFF ==="
CT=$(login 09120001001 /tmp/w15-content-headers.txt)
check "$CT" /admin/articles 200 || true
check "$CT" /admin/courses 200 || true
check "$CT" /admin/orders 403 || true
check "$CT" /admin/settings 403 || true

echo "=== EMPTY STAFF ==="
ET=$(login 09120001005 /tmp/w15-empty-headers.txt)
check "$ET" /admin/me/permissions 200 || true
check "$ET" /admin/courses 403 || true

echo "=== DONE ==="
python3 - <<'PY'
import json
rows=[json.loads(l) for l in open('/tmp/w15-smoke-report.jsonl') if l.strip()]
ok=sum(1 for r in rows if r.get('ok') is True)
fail=sum(1 for r in rows if r.get('ok') is False)
print(json.dumps({"total":len(rows),"ok":ok,"fail":fail}, indent=2))
open('/tmp/w15-smoke-summary.json','w').write(json.dumps({"total":len(rows),"ok":ok,"fail":fail,"rows":rows},indent=2))
raise SystemExit(0 if fail==0 else 1)
PY
