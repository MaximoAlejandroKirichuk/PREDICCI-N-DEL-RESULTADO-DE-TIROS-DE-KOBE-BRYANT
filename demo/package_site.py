"""Package the static demo without the local shot archive or group report."""

import argparse
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

DEMO = Path(__file__).resolve().parent
PUBLIC_FILES = (
    "index.html",
    "style.css",
    "app.mjs",
    "court.mjs",
    "history.mjs",
    "i18n.mjs",
    "model.mjs",
    "model.json",
    "scoreboard.mjs",
    "shot-visual.mjs",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "output", nargs="?", type=Path, default=DEMO.parent / "kobe-shot-lab-netlify.zip"
    )
    output = parser.parse_args().output
    output.parent.mkdir(parents=True, exist_ok=True)
    files = {name: (DEMO / name).read_bytes() for name in PUBLIC_FILES}
    files["index.html"] = files["index.html"].replace(b" data-local-archive", b"", 1)

    with ZipFile(output, "w", compression=ZIP_DEFLATED) as package:
        for name, content in files.items():
            package.writestr(name, content)
    print(output.resolve())


if __name__ == "__main__":
    main()
