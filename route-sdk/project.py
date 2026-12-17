"""Resolve a route workspace once. Never store inference results in another route."""

import json, os
from pathlib import Path

sdk = Path(__file__).resolve().parent
repo = sdk.parent


def settings(p):
    return json.loads(p.read_text(encoding="utf8"))


root = Path(
    os.environ.get("OPENDGO_PROJECT")
    or repo / settings(repo / "opendgo.json")["project"]
).resolve()
project = settings(root / "project.json")
package = root / "package"
models = Path(os.environ.get("OPENDGO_MODELS", sdk / "models"))
