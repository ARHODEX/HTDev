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
        with patch.object(release, "stage", "migration", create=True), patch.object(
            release.subprocess, "run", return_value=subprocess.CompletedProcess([], 17, b"private-fixture")
        ), contextlib.redirect_stdout(io.StringIO()) as out:
            with self.assertRaises(SystemExit) as failure:
                release.run("docker", "compose")
            self.assertIn("migration", str(failure.exception))
            self.assertNotIn("private-fixture", str(failure.exception) + out.getvalue())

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
