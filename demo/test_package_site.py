"""Verify the source-controlled Netlify build and its publish boundary."""

import subprocess
import sys
import tempfile
import tomllib
import unittest
from pathlib import Path
from shutil import copytree
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
EXPECTED = {
    "index.html", "style.css", "app.mjs", "court.mjs", "history.mjs",
    "i18n.mjs", "model.mjs", "model.json", "scoreboard.mjs", "shot-visual.mjs",
}


class PackageSiteTests(unittest.TestCase):
    def test_netlify_build_publishes_only_site_files(self):
        with tempfile.TemporaryDirectory() as scratch:
            checkout = Path(scratch)
            copytree(ROOT / "demo", checkout / "demo", ignore=lambda _, names: {
                name for name in names if name in {"__pycache__", "history.json", "informe-kobe.pdf"}
            })
            (checkout / "demo" / "history.json").write_text("not for publication")
            (checkout / "demo" / "informe-kobe.pdf").write_text("not for publication")
            with (ROOT / "netlify.toml").open("rb") as file:
                build = tomllib.load(file)["build"]
            command = build["command"].split()
            self.assertEqual(command[0], "python3")
            subprocess.run([sys.executable, *command[1:]], cwd=checkout, check=True, capture_output=True)
            published = checkout / build["publish"]
            self.assertEqual({path.name for path in published.iterdir()}, EXPECTED)
            self.assertNotIn("data-local-archive", (published / "index.html").read_text())

            stale = published / "history.json"
            stale.write_text("local file")
            result = subprocess.run(
                [sys.executable, *command[1:]], cwd=checkout, capture_output=True, text=True
            )
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("history.json", result.stderr)
            self.assertEqual(stale.read_text(), "local file")

    def test_existing_zip_cli_still_emits_site_files_at_the_root(self):
        with tempfile.TemporaryDirectory() as scratch:
            output = Path(scratch) / "release.zip"
            subprocess.run(
                [sys.executable, ROOT / "demo/package_site.py", output],
                check=True, capture_output=True,
            )
            with ZipFile(output) as package:
                self.assertEqual(set(package.namelist()), EXPECTED)
                self.assertNotIn(b"data-local-archive", package.read("index.html"))


if __name__ == "__main__":
    unittest.main()
