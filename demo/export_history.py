"""Build the demo's compact historical lookup from the local shot CSV."""
import csv
import json
from pathlib import Path

DEMO = Path(__file__).resolve().parent
FEATURES = (
    "action_type", "combined_shot_type", "loc_x", "loc_y", "minutes_remaining",
    "period", "playoffs", "season", "seconds_remaining", "shot_distance",
    "shot_type", "shot_zone_area", "shot_zone_basic", "shot_zone_range", "opponent",
)
FIELDS = FEATURES + ("shot_id", "shot_made_flag", "game_date", "matchup")
INTEGERS = {
    "loc_x", "loc_y", "minutes_remaining", "period", "playoffs", "seconds_remaining",
    "shot_distance", "shot_id", "shot_made_flag",
}


def value(row, field):
    raw = row[field]
    if field == "shot_made_flag":
        return int(float(raw)) if raw else None
    return int(raw) if field in INTEGERS else raw


def main():
    source = DEMO.parent / "data 2.csv"
    if not source.is_file():
        raise SystemExit('Place the original shot dataset at "data 2.csv" in the repository root.')
    with source.open(newline="", encoding="utf-8") as stream:
        rows = [[value(row, field) for field in FIELDS] for row in csv.DictReader(stream)]
    archive = {"fields": FIELDS, "rows": rows}
    (DEMO / "history.json").write_text(
        json.dumps(archive, separators=(",", ":")) + "\n", encoding="utf-8"
    )
    print(f"Indexed {len(rows):,} shots.")


if __name__ == "__main__":
    main()
