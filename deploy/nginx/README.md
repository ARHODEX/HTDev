# Nginx امن برای DXCode (حالت حداکثری)

پروکسی فقط به `127.0.0.1:4000` (وب) و `127.0.0.1:4100` (API).

## Path Traversal

نام حمله: **Path Traversal** / **Directory Traversal**.  
بلاک دقیق segment (`/../`، `%2e%2e%2f`، double-encode، …) — نه هر `..` وسط توکن.

## میزبان فعلی DXCode

پیکربندی فعال در `/etc/nginx/projects/zharfa-production/site.conf` است. راهنمای انتقال میزبان و بازگشت به نسخهٔ قبل در [راهنمای انتشار](../RELEASE.md) آمده است. فرمان‌های بخش بعد مخصوص نصب اولیه در یک محیط جداگانه‌اند.

## نصب اولیه در محیط آزمایشی

```bash
cd ~/HTDev && git pull

sudo mkdir -p /var/www/certbot /var/www/empty /etc/nginx/snippets /etc/nginx/conf.d

sudo cp deploy/nginx/conf.d/dxcode-maps.conf \
        deploy/nginx/conf.d/dxcode-http.conf /etc/nginx/conf.d/

sudo cp deploy/nginx/snippets/dxcode-proxy.conf \
        deploy/nginx/snippets/dxcode-security.conf \
        deploy/nginx/snippets/dxcode-headers-web.conf \
        deploy/nginx/snippets/dxcode-headers-api.conf \
        /etc/nginx/snippets/

# فقط server{} — zone/upstream در conf.d است
sudo sed -e 's/YOUR_DOMAIN/dxcode.ir/g' \
         -e 's/YOUR_API_DOMAIN/api.dxcode.ir/g' \
         deploy/nginx/dxcode.conf \
  | sudo tee /etc/nginx/sites-available/dxcode >/dev/null

sudo ln -sf /etc/nginx/sites-available/dxcode /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# اگر ssl_certificate مسیر دیگری دارید اصلاح کنید؛ SAN مشترک → live/dxcode.ir
sudo nginx -t && sudo systemctl reload nginx
```

اگر `nginx -t` از duplicate `limit_req_zone` / `upstream` خطا داد، تعریف تکراری را از فایل‌های قدیمی داخل `sites-available` یا `conf.d` حذف کنید.

## چه چیزهایی سخت شده؟

| مورد | کار |
|------|-----|
| Path Traversal | maps + security snippet |
| Method allow-list | وب: GET/HEAD/POST/PUT/PATCH/DELETE/OPTIONS (BFF) — API: REST+OPTIONS |
| Rate limit | عمومی / auth سخت‌تر / API / استاتیک |
| TLS 1.2/1.3 | بدون session tickets؛ early data خاموش |
| هدرها | HSTS preload، XFO DENY، بدون CSP ضعیف تکراری |
| Scanner UA | nikto/sqlmap/nmap/… |
| Probe paths | `.env` `.git` wp-admin phpmyadmin … |
| default_server :80 | `444` برای Host ناشناس |
| Proxy | حذف Server/X-Powered-By، خنثی‌سازی X-Original-URL |

## تست سریع

```bash
curl -sI https://dxcode.ir | head
curl -sI -X PUT https://dxcode.ir/          # 405
curl -sI --path-as-is 'https://dxcode.ir/../../etc/passwd'  # 400/404
curl -sI 'https://dxcode.ir/.git/HEAD'      # 404
curl -s https://api.dxcode.ir/health
```

## Batch 03: trusted edge rollout and rollback (not deployed)

No tracked CDN provider, published proxy CIDR allowlist, or real-IP header contract was found. The socket peer is therefore **not proven to be the visitor**. With a CDN, configure Nginx `set_real_ip_from` only for the provider's authenticated/current origin ranges and the provider-documented `real_ip_header`; restrict origin ingress accordingly. Never trust `0.0.0.0/0` or arbitrary incoming `X-Forwarded-For`. Validate the actual chain before enabling visitor-based rate-limit claims. `$remote_addr` in the tracked snippet must be the result of that verified real-IP configuration.

1. Provision the same random `INTERNAL_PROXY_SECRET` (at least 32 characters) in Web/API environment and a root-readable `/etc/nginx/snippets/dxcode-trusted-edge.conf` setting `$dxcode_proxy_secret`. Keep it outside Git; do not print it in diagnostics. Compose already passes the environment file to these services.
2. Keep Web/API ports restricted to the trusted host/network. The public Nginx boundary overwrites identity headers and removes incoming internal correlation/signature headers. BFF-to-API correlation is separately HMAC authenticated. Missing configuration ignores forwarded identity and falls back to the socket peer; it does not authenticate arbitrary headers.
3. Validate rendered compose configuration without exposing environment contents. Run `nginx -t`, reload, and exercise Nginx → Web → API with controlled test accounts. Verify spoofed public headers are discarded, two independent clients are distinguished, and OWNER `/admin/diagnostics` reports configuration present. Configuration presence alone is not deployment verification.
4. Check auth rate limiting, checkout/recheck correlation and VOD authorization before opening traffic. Never retry a payment or license issuance just to test deployment.
5. Roll back application and Nginx configuration together to the previous compatible release; keep the protected secret file until all compatible processes stop. Preserve database records and durable `IN_PROGRESS` provisioning claims. Do not reset unknown outcomes, delete keys, or roll back financial data. If edge identity is disabled, expect shared socket-based limits and monitor rejection rates.

Local Nginx execution and deployed CDN/proxy behavior remain **NOT VERIFIED**. No live server was edited.

The tracked production Compose file publishes Web on 127.0.0.1:4000 and API on 127.0.0.1:4100. The upstreams in conf.d/dxcode-http.conf use those same addresses. Before rollout, confirm the actual Compose project, port mappings, enabled virtual hosts, upstream destinations and CDN-origin restrictions with the operator. Inspect selected port bindings with docker compose port rather than dumping resolved environment values. These repository defaults do not establish the live topology.
