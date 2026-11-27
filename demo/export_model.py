"""Export the main model by running the trusted, checked-in notebook once."""

import hashlib
import json
import os
import re
from contextlib import chdir
from pathlib import Path

DEMO = Path(__file__).resolve().parent
ROOT = DEMO.parent
NOTEBOOK = ROOT / "kobe_red_neuronal.ipynb"
# Imports, load, clean, engineer, encode, split, scale, cast, build, fit, predict.
MODEL_CELLS = (2, 4, 15, 16, 19, 21, 22, 23, 24, 27, 29, 32, 36)
PRESETS = (0, 3, 5, 7, 8)


def write_json(name, data):
    (DEMO / name).write_text(
        json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )


def main():
    csv = ROOT / "data 2.csv"
    if not csv.is_file():
        raise SystemExit('Place the original Kobe Bryant Shot Selection CSV at "data 2.csv" in the repository root.')
    notebook_bytes = NOTEBOOK.read_bytes()
    notebook = json.loads(notebook_bytes)
    cells = notebook["cells"]
    env = {}
    os.environ.setdefault("MPLBACKEND", "Agg")
    with chdir(ROOT):
        for index in MODEL_CELLS:
            exec(compile("".join(cells[index]["source"]), f"{NOTEBOOK.name}:{index}", "exec"), env)

    model = env["modelo"]
    columns = env["X"].columns.tolist()
    x_raw, df = env["X_sin_codificar"], env["df"]
    categories = {}
    for field in env["categoricas"]:
        categories[field] = {
            value: f"{field}_{value}" for value in sorted(x_raw[field].unique())
        }

    scaler = env["scaler"]
    stats = dict(zip(env["continuas"], zip(scaler.mean_.tolist(), scaler.scale_.tolist())))
    features = (set(x_raw.columns) - {"tiempo_restante_seg", "es_final_periodo"}) | {
        "minutes_remaining", "seconds_remaining",
    }
    outputs = "".join(
        "".join(output.get("text", [])) for output in cells[36]["outputs"]
    )
    recorded = re.search(r"\[([0-9.\s]+)\]", outputs)
    historical = [float(value) for value in recorded[1].split()] if recorded else []
    examples = []
    for position, row_index in enumerate(env["X_test"].index[:10]):
        row = df.loc[row_index]
        examples.append({
            "id": int(row["shot_id"]),
            "shot": {field: row[field] if field in categories else int(row[field]) for field in sorted(features)},
            "vector": env["X_test_final"][position].tolist(),
            "notebookProbability": float(env["y_prob"][position]),
            "recordedProbability": historical[position] if position < len(historical) else None,
        })

    layers = []
    for layer in model.layers:
        weights, bias = layer.get_weights()
        layers.append({"activation": layer.activation.__name__, "weights": weights.tolist(), "bias": bias.tolist()})
    if len(columns) != 141 or [layer["activation"] for layer in layers] != ["relu", "sigmoid"]:
        raise SystemExit("Unexpected notebook model: review the browser inference contract before exporting.")

    write_json("model.json", {
        "source": {
            "notebookSha256": hashlib.sha256(notebook_bytes).hexdigest(),
            "csvSha256": hashlib.sha256(csv.read_bytes()).hexdigest(),
            "tensorflow": env["tf"].__version__,
        },
        "columns": columns,
        "categories": categories,
        "scaler": stats,
        "layers": layers,
        "presets": [{key: examples[i][key] for key in ("id", "shot")} for i in PRESETS],
    })
    write_json("parity.json", {"examples": examples})
    print(f"Exported model.json and parity.json; held-out shot #{examples[0]['id']}: {examples[0]['notebookProbability']:.8f}")


if __name__ == "__main__":
    main()
