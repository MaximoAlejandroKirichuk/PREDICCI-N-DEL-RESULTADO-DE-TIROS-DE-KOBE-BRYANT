"""Package the public demo as a ZIP or a static publish directory."""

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


def write_directory(output, files):
    if output.is_symlink() or (output.exists() and not output.is_dir()):
        raise SystemExit(f"Publish destination is not a regular directory: {output}")
    output.mkdir(parents=True, exist_ok=True)
    unexpected = sorted(
        entry.name for entry in output.iterdir()
        if entry.name not in files or entry.is_symlink() or not entry.is_file()
    )
    if unexpected:
        raise SystemExit(f"Unexpected entries in publish directory {output}: {', '.join(unexpected)}")
    for name, content in files.items():
        (output / name).write_bytes(content)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "output", nargs="?", type=Path, help="ZIP path (default: kobe-shot-lab-netlify.zip)"
    )
    parser.add_argument("--directory", type=Path, help="Generate a static publish directory, without a ZIP")
    args = parser.parse_args()
    if args.directory is not None and args.output is not None:
        parser.error("specify a ZIP path or --directory, not both")
    output = args.directory or args.output or DEMO.parent / "kobe-shot-lab-netlify.zip"
    files = {name: (DEMO / name).read_bytes() for name in PUBLIC_FILES}
    files["index.html"] = files["index.html"].replace(b" data-local-archive", b"", 1)

    if args.directory is not None:
        write_directory(output, files)
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        with ZipFile(output, "w", compression=ZIP_DEFLATED) as package:
            for name, content in files.items():
                package.writestr(name, content)
    print(output.resolve())


if __name__ == "__main__":
    main()
