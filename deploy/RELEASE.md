# DXCode release from main

Approval requires a disposable Ubuntu rehearsal with the same Compose version, BuildKit, seven named volumes and six running services. Exercise a failed build, failed migration, readiness failure, old-image restart, and a database restore into a separate database. Measure free Docker storage during the sequential builds. The 8 GiB check is a floor, not a measurement of required space. Check available space for the dump and take a recoverable host backup of PostgreSQL, media, VOD keys, Redis and deployment secrets before migration. Retain previous release assets. Record the previous and target schema revisions and determine whether the old applications can read the migrated schema before authorizing rollout.

## First transition on the Ubuntu host

After the approved candidate reaches remote main, enter a root shell in /root/htdev-main. Confirm the running security checkout is 1063dec, the current project is htdev, and review only the names from git status. If there are other tracked changes, reconcile them separately. Inspect the existing scripts/prod-up.sh privately and leave it in place. The candidate uses deploy/release.py. Compare the active /etc/nginx/projects/zharfa-production/site.conf with the release routes locally. Confirm the verified CDN address ranges, header overwrites, real-IP trust, origin ingress policy, TLS, and whether error interception is enabled. Keep the live site in place. Review all host overrides before proceeding.

Run after approval, one step at a time. Stop on any error.

```bash
set -eu
cd /root/htdev-main
umask 077
git fetch origin main
test "$(git rev-parse HEAD)" = 1063decfa89cd0f87a865812c58bf9f10a51154d
test -z "$(git diff HEAD --name-only -- . ':(exclude)production.override.yml')"
transition=$(mktemp -d /root/htdev-transition.XXXXXXXX)
cp -p .env.production production.override.yml "$transition/"
if test -e scripts/prod-up.sh; then cp -p scripts/prod-up.sh "$transition/"; fi
git show origin/main:deploy/release.py > "$transition/release.py"
python3 "$transition/release.py" prepare
git restore --source=HEAD --staged --worktree -- production.override.yml
if git show-ref --verify --quiet refs/heads/main; then
  git switch main
else
  git switch --track origin/main
fi
git pull --ff-only origin main
cp -p "$transition/production.override.yml" production.override.yml
cmp -s .env.production "$transition/.env.production"
if test -e "$transition/prod-up.sh"; then cmp -s scripts/prod-up.sh "$transition/prod-up.sh"; fi
pnpm prod:up
```

Save the snapshot ID printed by prepare. The release runner takes an exclusive lock, validates container identities, builds application images from a Git archive, verifies a custom-format PostgreSQL dump inventory, runs migrations, and replaces only the four application services. PostgreSQL and Redis remain in place. Failure after migration or during recreation may leave the new schema or mixed application versions. The runner stops and reports the stage. Review the migration result privately before any retry.

Subsequent approved releases use:

```bash
git pull --ff-only origin main
pnpm prod:up
```

## Rollback

Select the protected snapshot for the last healthy deployment. After confirming schema compatibility, run from /root/htdev-main:

```bash
python3 deploy/release.py rollback PREVIOUS_SNAPSHOT_ID --schema-compatible
```

This restores the saved application images using the saved Compose configuration and environment. It verifies the resulting image identities and container health. Keep the deployment checkout and protected backups until the recovery is reviewed. For incompatible schemas, stop and use the separately rehearsed data recovery procedure with operator authorization. Restoring an older database can discard transactions recorded since the backup.

## P0 acceptance

Use one designated existing account and a separate authorized new account. From an approved origin access path, visit the normal HTTPS hostname with trusted certificate validation and unchanged Host/SNI. Use a fresh private browser profile and fresh SMS challenge for each flow. Enter the code only in the normal form. Check the authenticated dashboard after reload and logout. Registration must accept display name and username with email omitted. Record UTC time, route, status, response media type, completion and safe request ID only. Repeat with fresh authorized identities/challenges through the public CDN. Compare with the pre-existing WCDN incident record. Do not export a HAR or log bodies, phone numbers, credentials or cookies. Keep P0 open until public JSON transfers complete and both genuine flows persist the expected session.
