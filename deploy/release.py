"""DXCode scoped Ubuntu release runner. All Compose output may contain secrets."""
import fcntl
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/root/htdev-main")
STORE = Path("/var/backups/htdev/releases")
APPS = ("api", "worker", "admin", "web")
SERVICES = (*APPS, "postgres", "redis")
PORTS = {"api": (4100, 4000), "worker": (4101, 4001), "admin": (4200, 3000), "web": (4000, 3000)}
FILES = ("docker-compose.prod.yml", "production.override.yml", ".env.production")


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def run(*args, output=subprocess.PIPE):
    STORE.mkdir(parents=True, exist_ok=True, mode=0o700)
    require(
        STORE.stat().st_mode & 0o077 == 0
        and STORE.stat().st_uid == os.geteuid(),
        "Release log directory must be private",
    )

    fd, filename = tempfile.mkstemp(
        prefix="command-",
        suffix=".log",
        dir=STORE,
    )

    with os.fdopen(fd, "wb") as log:
        result = subprocess.run(
            args,
            stdout=output,
            stderr=log,
        )

        if result.returncode != 0 and result.stdout:
            log.write(b"\n--- STDOUT ---\n")
            log.write(result.stdout)

    if result.returncode != 0:
        raise SystemExit(
            f"{args[0]} failed during {stage} "
            f"(exit {result.returncode}). "
            f"Private diagnostics: {filename}"
        )

    Path(filename).unlink(missing_ok=True)
    return (result.stdout or b"").decode().strip()


def compose(folder, *args, overlay=None, output=subprocess.PIPE):
    flags = ["-p", "htdev", "--project-directory", str(folder), "--env-file", str(folder / FILES[2])]
    for name in FILES[:2]:
        flags += ["-f", str(folder / name)]
    if overlay:
        flags += ["-f", str(overlay)]
    return run("docker", "compose", *flags, *args, output=output)


def check_disk_headroom(min_gib=8):
    docker_root = Path(
        run("docker", "info", "--format", "{{.DockerRootDir}}")
    )

    for label, path in (
        ("project", ROOT),
        ("docker", docker_root),
        ("backup", STORE),
        ("temporary", Path(tempfile.gettempdir())),
    ):
        free = shutil.disk_usage(path).free
        gib = free / 1024**3

        print(
            f"Disk {label}: {gib:.2f} GiB available",
            flush=True,
        )

        require(
            free >= min_gib * 1024**3,
            f"Insufficient disk headroom: {label}",
        )


def validate(folder):
    cfg = json.loads(compose(folder, "--profile", "tools", "config", "--format", "json"))
    require(set(cfg["services"]) == {*SERVICES, "migrate"}, "Unexpected service set")
    names = {"zharfa_prod_" + v for v in ("pg", "redis", "attachments", "media", "vod_masters", "vod_packages", "vod_keys")}
    require(set(cfg["volumes"]) == names, "Unexpected volumes")
    for key, v in cfg["volumes"].items():
        require(v.get("external") and v["name"] == "htdev_" + key, "Unexpected volume identity")
        run("docker", "volume", "inspect", v["name"])
    net = cfg["networks"]["zharfa_prod"]
    require(net.get("external") and net["name"] == "htdev_zharfa_prod", "Unexpected network")
    for name in SERVICES:
        svc = cfg["services"][name]
        require(all(v["type"] == "volume" for v in svc.get("volumes", [])), "Unexpected bind mount")
        ports = [(p.get("host_ip"), int(p["published"]), int(p["target"])) for p in svc.get("ports", [])]
        require(ports == ([("127.0.0.1", *PORTS[name])] if name in PORTS else []), "Unexpected port binding: " + name)


def containers(folder):
    cfg = json.loads(compose(folder, "config", "--format", "json"))
    images = {}
    for service in SERVICES:
        cid = compose(folder, "ps", "-q", service)
        data = json.loads(run("docker", "inspect", cid))[0]
        labels = data["Config"]["Labels"]
        require(labels.get("com.docker.compose.project") == "htdev" and labels.get("com.docker.compose.service") == service, "Container identity mismatch")
        require(data["State"]["Health"]["Status"] == "healthy", service + " is unhealthy")
        if service in APPS:
            published, target = PORTS[service]
            require(data["NetworkSettings"]["Ports"].get(f"{target}/tcp") == [{"HostIp": "127.0.0.1", "HostPort": str(published)}], "Running port mismatch")
        mounts = {v["target"]: cfg["volumes"][v["source"]]["name"] for v in cfg["services"][service].get("volumes", []) if v["type"] == "volume"}
        actual = {v["Destination"]: v["Name"] for v in data["Mounts"] if v["Type"] == "volume"}
        require(actual == mounts, "Running volume identity mismatch: " + service)
        require("htdev_zharfa_prod" in data["NetworkSettings"]["Networks"], "Running network mismatch")
        images[service] = data["Image"]
    return images


def snapshot():
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    folder = STORE / stamp
    folder.mkdir()
    for name in FILES:
        shutil.copyfile(ROOT / name, folder / name)
    pins = {}
    for service, image in containers(ROOT).items():
        tag = f"htdev-rollback-{service}:{stamp.lower()}"
        run("docker", "tag", image, tag)
        pins[service] = {"image": tag}
    (folder / "rollback.json").write_text(json.dumps({"services": pins}))
    (folder / "images.json").write_text(json.dumps(containers(ROOT)))
    print("Protected rollback snapshot", stamp, flush=True)
    return folder


def backup(folder):
    path = folder / "database.dump"
    with path.open("xb") as out:
        compose(ROOT, "exec", "-T", "postgres", "sh", "-ec",
                'pg_dump --format=custom -U "$POSTGRES_USER" "$POSTGRES_DB"', output=out)
    with path.open("rb") as inp:
        verify = subprocess.run(["docker", "exec", "-i", "zharfa-prod-postgres", "pg_restore", "--list"],
                                stdin=inp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    require(verify.returncode == 0, "Database backup inventory verification failed")


def write_release_state(revision, snapshot, phase, backup=None):
    state = {
        "revision": revision,
        "previous_snapshot": snapshot,
        "phase": phase,
        "backup": backup,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    fd, filename = tempfile.mkstemp(
        prefix=".release-state-",
        dir=STORE,
    )

    with os.fdopen(fd, "w") as out:
        json.dump(state, out, indent=2)
        out.flush()
        os.fsync(out.fileno())

    os.replace(filename, STORE / "pending-release.json")


def archive_recovered_release(snapshot):
    pending = STORE / "pending-release.json"

    if not pending.exists():
        return

    state = json.loads(pending.read_text())

    require(
        state["previous_snapshot"] == snapshot,
        "Recovery snapshot does not match pending release",
    )

    stamp = datetime.now(timezone.utc).strftime(
        "%Y%m%dT%H%M%S%fZ"
    )

    destination = STORE / f"recovered-release-{stamp}.json"

    os.replace(pending, destination)

    print(
        "Recovered release state archived: " + destination.name,
        flush=True,
    )


def require_no_pending_release():
    require(
        not (STORE / "pending-release.json").exists(),
        "Unresolved deployment state exists. "
        "Review pending-release.json before continuing.",
    )


def execute(action):
    global stage
    require(Path.cwd() == ROOT and os.geteuid() == 0, "Run from /root/htdev-main as its operator")
    os.umask(0o077)
    STORE.mkdir(parents=True, exist_ok=True, mode=0o700)
    require(STORE.stat().st_mode & 0o077 == 0 and STORE.stat().st_uid == 0, "Backup directory must be root-private")
    with (STORE / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        execute_locked(action)


def execute_locked(action):
    global stage
    run("nginx", "-t")
    if action == "rollback":
        require(len(sys.argv) == 4 and sys.argv[3] == "--schema-compatible", "Supply snapshot ID and explicit --schema-compatible")
        folder = STORE / sys.argv[2]
        require(folder.parent == STORE and folder.resolve().parent == STORE, "Invalid snapshot")
        pending = STORE / "pending-release.json"

        if pending.exists():
            state = json.loads(pending.read_text())

            require(
                state["previous_snapshot"] == folder.name,
                "Rollback must match pending release snapshot",
            )

        validate(folder)
        expected = json.loads((folder / "images.json").read_text())
        pins = json.loads((folder / "rollback.json").read_text())["services"]
        for svc in APPS:
            require(run("docker", "image", "inspect", "-f", "{{.Id}}", pins[svc]["image"]) == expected[svc], "Rollback image mismatch")
        compose(folder, "up", "-d", "--wait", "--wait-timeout", "180", "--no-build", "--no-deps", *APPS, overlay=folder / "rollback.json")
        require(containers(folder) == expected, "Rollback verification failed")

        archive_recovered_release(folder.name)

        print("Rollback verified", folder.name, flush=True)

        return
    require(action in {"prepare", "deploy"}, "Expected prepare, deploy or rollback")
    require_no_pending_release()
    validate(ROOT)
    if action == "prepare":
        snapshot()
        return
    rev = run("git", "rev-parse", "HEAD")
    require(run("git", "branch", "--show-current") == "main" and rev == run("git", "rev-parse", "origin/main"), "Expected synchronized main")
    require(all((ROOT / f).is_file() and not (ROOT / f).is_symlink() for f in FILES), "Unexpected release file")
    require(not run("git", "diff", "HEAD", "--name-only", "--", ".", ":(exclude)production.override.yml"), "Tracked source changes present")
    check_disk_headroom()
    mem = next(int(line.split()[1]) for line in Path("/proc/meminfo").read_text().splitlines() if line.startswith("MemAvailable:"))
    require(mem >= 1024**2, "Less than 1 GiB available RAM")
    previous = containers(ROOT)
    matches = [
        p for p in sorted(STORE.glob("*/images.json"))
        if json.loads(p.read_text()) == previous
    ]

    require(
        matches,
        "Capture current running release using prepare before changing checkout",
    )

    previous_snapshot = matches[-1].parent

    validate(previous_snapshot)

    require(
        containers(previous_snapshot) == previous,
        "Previous release snapshot does not match running services",
    )

    previous_pins = json.loads(
        (previous_snapshot / "rollback.json").read_text()
    )["services"]

    for svc in APPS:
        require(
            run(
                "docker", "image", "inspect",
                "-f", "{{.Id}}",
                previous_pins[svc]["image"],
            ) == previous[svc],
            "Previous rollback image missing or changed: " + svc,
        )

    print(
        "Previous protected snapshot: " + previous_snapshot.name,
        flush=True,
    )
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)
        source = directory / "src"
        source.mkdir()
        archive = directory / "src.tar"
        run("git", "archive", "-o", str(archive), rev)
        run(
            "tar", "--same-permissions", "--no-same-owner",
            "-xf", str(archive), "-C", str(source),
        )
        overlay = directory / "build.json"
        overlay.write_text(json.dumps({"services": {svc: {"image": f"htdev-{svc}:{rev}", "build": {
            "context": str(source), "labels": {"org.opencontainers.image.revision": rev}}} for svc in (*APPS, "migrate")}}))
        for svc in (*APPS, "migrate"):
            stage = "build " + svc
            print(stage, flush=True)
            check_disk_headroom()
            started = time.monotonic()
            compose(ROOT, "build", svc, overlay=overlay)
            elapsed = time.monotonic() - started

            print(
                f"Build {svc}: completed in {elapsed:.1f}s",
                flush=True,
            )

            check_disk_headroom()
        stage = "pre-migration backup"
        backup_dir = Path(tempfile.mkdtemp(dir=STORE, prefix="backup-"))
        backup(backup_dir)

        write_release_state(
            rev,
            previous_snapshot.name,
            "migration_started",
            backup_dir.name,
        )

        stage = "migration"
        compose(ROOT, "run", "--rm", "--no-deps", "migrate", overlay=overlay)
        write_release_state(
            rev,
            previous_snapshot.name,
            "migration_completed",
            backup_dir.name,
        )

        stage = "service startup and readiness"

        write_release_state(
            rev,
            previous_snapshot.name,
            "startup_started",
            backup_dir.name,
        )
        compose(ROOT, "up", "-d", "--no-build", "--no-deps", "--wait", "--wait-timeout", "180", *APPS, overlay=overlay)
        active = containers(ROOT)
        for svc in APPS:
            require(active[svc] == run("docker", "image", "inspect", "-f", "{{.Id}}", f"htdev-{svc}:{rev}"), "Release identity mismatch")
        write_release_state(
            rev,
            previous_snapshot.name,
            "services_healthy",
            backup_dir.name,
        )

        snapshot()

        (STORE / "pending-release.json").unlink()

        print("Healthy release", rev, flush=True)


if __name__ == "__main__":
    stage = "preflight"
    execute(sys.argv[1] if len(sys.argv) > 1 else "")
