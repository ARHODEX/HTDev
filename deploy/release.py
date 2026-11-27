"""DXCode scoped Ubuntu release runner. All Compose output may contain secrets."""
import fcntl
import json
import os
import shutil
import subprocess
import sys
import tempfile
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
    result = subprocess.run(args, stdout=output, stderr=subprocess.DEVNULL)
    require(result.returncode == 0, f"{args[0]} failed during {stage}. Inspect locally before continuing.")
    return (result.stdout or b"").decode().strip()


def compose(folder, *args, overlay=None, output=subprocess.PIPE):
    flags = ["-p", "htdev", "--project-directory", str(folder), "--env-file", str(folder / FILES[2])]
    for name in FILES[:2]:
        flags += ["-f", str(folder / name)]
    if overlay:
        flags += ["-f", str(overlay)]
    return run("docker", "compose", *flags, *args, output=output)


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
        validate(folder)
        expected = json.loads((folder / "images.json").read_text())
        pins = json.loads((folder / "rollback.json").read_text())["services"]
        for svc in APPS:
            require(run("docker", "image", "inspect", "-f", "{{.Id}}", pins[svc]["image"]) == expected[svc], "Rollback image mismatch")
        compose(folder, "up", "-d", "--wait", "--wait-timeout", "180", "--no-build", "--no-deps", *APPS, overlay=folder / "rollback.json")
        require(containers(folder) == expected, "Rollback verification failed")
        return
    require(action in {"prepare", "deploy"}, "Expected prepare, deploy or rollback")
    validate(ROOT)
    if action == "prepare":
        snapshot()
        return
    rev = run("git", "rev-parse", "HEAD")
    require(run("git", "branch", "--show-current") == "main" and rev == run("git", "rev-parse", "origin/main"), "Expected synchronized main")
    require(all((ROOT / f).is_file() and not (ROOT / f).is_symlink() for f in FILES), "Unexpected release file")
    require(not run("git", "diff", "HEAD", "--name-only", "--", ".", ":(exclude)production.override.yml"), "Tracked source changes present")
    require(shutil.disk_usage(ROOT).free >= 8 * 1024**3, "Insufficient build disk headroom")
    mem = next(int(line.split()[1]) for line in Path("/proc/meminfo").read_text().splitlines() if line.startswith("MemAvailable:"))
    require(mem >= 1024**2, "Less than 1 GiB available RAM")
    previous = containers(ROOT)
    matches = [p for p in sorted(STORE.glob("*/images.json")) if json.loads(p.read_text()) == previous]
    require(matches, "Capture current running release using prepare before changing checkout")
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)
        source = directory / "src"
        source.mkdir()
        archive = directory / "src.tar"
        run("git", "archive", "-o", str(archive), rev)
        run("tar", "-xf", str(archive), "-C", str(source))
        overlay = directory / "build.json"
        overlay.write_text(json.dumps({"services": {svc: {"image": f"htdev-{svc}:{rev}", "build": {
            "context": str(source), "labels": {"org.opencontainers.image.revision": rev}}} for svc in (*APPS, "migrate")}}))
        for svc in (*APPS, "migrate"):
            stage = "build " + svc
            print(stage, flush=True)
            compose(ROOT, "build", svc, overlay=overlay)
        stage = "pre-migration backup"
        backup_dir = Path(tempfile.mkdtemp(dir=STORE, prefix="backup-"))
        backup(backup_dir)
        stage = "migration"
        compose(ROOT, "run", "--rm", "--no-deps", "migrate", overlay=overlay)
        stage = "service startup and readiness"
        compose(ROOT, "up", "-d", "--no-build", "--no-deps", "--wait", "--wait-timeout", "180", *APPS, overlay=overlay)
        active = containers(ROOT)
        for svc in APPS:
            require(active[svc] == run("docker", "image", "inspect", "-f", "{{.Id}}", f"htdev-{svc}:{rev}"), "Release identity mismatch")
        snapshot()
        print("Healthy release", rev)


if __name__ == "__main__":
    stage = "preflight"
    execute(sys.argv[1] if len(sys.argv) > 1 else "")
