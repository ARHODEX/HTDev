import contextlib
import importlib.util
import io
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("release", Path(__file__).with_name("release.py"))
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class ReleaseGuardTests(unittest.TestCase):
    def test_external_volumes_required(self):
        config = {"services": {name: {} for name in (*release.SERVICES, "migrate")}, "volumes": {}}
        with patch.object(release, "compose", return_value=json.dumps(config)):
            with self.assertRaisesRegex(SystemExit, "Unexpected volumes"):
                release.validate(Path("."))

    def test_database_dump_must_be_readable_before_migration(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(release, "compose"), patch.object(
            release.subprocess, "run", return_value=subprocess.CompletedProcess([], 1)
        ):
            with self.assertRaisesRegex(SystemExit, "backup inventory"):
                release.backup(Path(directory))

    def test_failure_does_not_disclose_compose_output(self):
        with tempfile.TemporaryDirectory() as directory:
            store = Path(directory)

            with patch.object(release, "STORE", store), patch.object(
                release, "stage", "migration", create=True
            ), patch.object(
                release.subprocess,
                "run",
                return_value=subprocess.CompletedProcess(
                    [], 17, b"private-fixture"
                ),
            ), contextlib.redirect_stdout(io.StringIO()) as out:
                with self.assertRaises(SystemExit) as failure:
                    release.run("docker", "compose")

                self.assertIn("migration", str(failure.exception))
                self.assertNotIn(
                    "private-fixture",
                    str(failure.exception) + out.getvalue(),
                )

                logs = list(store.glob("command-*.log"))

                self.assertEqual(len(logs), 1)
                self.assertEqual(logs[0].stat().st_mode & 0o777, 0o600)
                self.assertIn(b"private-fixture", logs[0].read_bytes())

    def test_success_removes_private_command_log(self):
        with tempfile.TemporaryDirectory() as directory:
            store = Path(directory)

            with patch.object(release, "STORE", store), patch.object(
                release.subprocess,
                "run",
                return_value=subprocess.CompletedProcess(
                    [], 0, b"success"
                ),
            ):
                self.assertEqual(release.run("fixture"), "success")
                self.assertEqual(list(store.glob("command-*.log")), [])

    def test_insufficient_docker_storage_blocks_release(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            docker = root / "docker"
            docker.mkdir()

            def usage(path):
                free = (
                    4 * 1024**3
                    if Path(path) == docker
                    else 20 * 1024**3
                )
                return type("Usage", (), {"free": free})()

            with patch.object(release, "ROOT", root), patch.object(
                release, "STORE", root
            ), patch.object(
                release, "run", return_value=str(docker)
            ), patch.object(
                release.shutil, "disk_usage", side_effect=usage
            ), contextlib.redirect_stdout(io.StringIO()):
                with self.assertRaisesRegex(
                    SystemExit,
                    "Insufficient disk headroom: docker",
                ):
                    release.check_disk_headroom()

    def test_pending_state_blocks_new_deployment(self):
        with tempfile.TemporaryDirectory() as directory:
            store = Path(directory)

            with patch.object(release, "STORE", store):
                release.require_no_pending_release()

                release.write_release_state(
                    "fixture-revision",
                    "fixture-snapshot",
                    "migration_started",
                    "fixture-backup",
                )

                with self.assertRaisesRegex(
                    SystemExit,
                    "Unresolved deployment state",
                ):
                    release.require_no_pending_release()

    def test_release_state_is_private_and_valid(self):
        with tempfile.TemporaryDirectory() as directory:
            store = Path(directory)

            with patch.object(release, "STORE", store):
                release.write_release_state(
                    "fixture-revision",
                    "fixture-snapshot",
                    "migration_started",
                    "fixture-backup",
                )

                path = store / "pending-release.json"
                state = json.loads(path.read_text())

                self.assertEqual(path.stat().st_mode & 0o777, 0o600)
                self.assertEqual(state["revision"], "fixture-revision")
                self.assertEqual(
                    state["previous_snapshot"],
                    "fixture-snapshot",
                )
                self.assertEqual(
                    state["phase"],
                    "migration_started",
                )
                self.assertEqual(state["backup"], "fixture-backup")

    def test_release_state_updates_atomically(self):
        with tempfile.TemporaryDirectory() as directory:
            store = Path(directory)

            with patch.object(release, "STORE", store):
                for phase in (
                    "migration_started",
                    "migration_completed",
                    "startup_started",
                    "services_healthy",
                ):
                    release.write_release_state(
                        "fixture-revision",
                        "fixture-snapshot",
                        phase,
                        "fixture-backup",
                    )

                    state = json.loads(
                        (store / "pending-release.json").read_text()
                    )

                    self.assertEqual(state["phase"], phase)
                    self.assertEqual(
                        state["backup"],
                        "fixture-backup",
                    )

                self.assertEqual(
                    list(store.glob(".release-state-*")),
                    [],
                )

    def test_recovery_archives_pending_state(self):
        with tempfile.TemporaryDirectory() as directory:
            store = Path(directory)

            with patch.object(release, "STORE", store):
                release.write_release_state(
                    "fixture-revision",
                    "previous-snapshot",
                    "startup_started",
                    "fixture-backup",
                )

                release.archive_recovered_release(
                    "previous-snapshot"
                )

                self.assertFalse(
                    (store / "pending-release.json").exists()
                )

                archives = list(
                    store.glob("recovered-release-*.json")
                )

                self.assertEqual(len(archives), 1)

                self.assertEqual(
                    json.loads(archives[0].read_text())["phase"],
                    "startup_started",
                )

                release.require_no_pending_release()

    def test_recovery_rejects_wrong_snapshot(self):
        with tempfile.TemporaryDirectory() as directory:
            store = Path(directory)

            with patch.object(release, "STORE", store):
                release.write_release_state(
                    "fixture-revision",
                    "previous-snapshot",
                    "migration_started",
                    "fixture-backup",
                )

                with self.assertRaisesRegex(
                    SystemExit,
                    "Recovery snapshot does not match",
                ):
                    release.archive_recovered_release(
                        "wrong-snapshot"
                    )

                self.assertTrue(
                    (store / "pending-release.json").exists()
                )

    def test_rollback_requires_explicit_schema_compatibility(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(release, "ROOT", Path.cwd()), patch.object(
            release, "STORE", Path(directory)
        ), patch.object(release.os, "geteuid", return_value=0), patch.object(
            release.Path, "stat", autospec=True, return_value=type("Stat", (), {"st_mode": 0o40700, "st_uid": 0})()
        ), patch.object(release, "run"), patch.object(release.sys, "argv", ["release.py", "rollback", "snapshot"]):
            with self.assertRaisesRegex(SystemExit, "schema-compatible"):
                release.execute("rollback")


if __name__ == "__main__":
    unittest.main()
