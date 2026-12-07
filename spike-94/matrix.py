"""Run the remaining bounded trials serially. Existing records are never overwritten."""
import argparse
import json
from run import ROOT, trial

jobs = [
    ("timeout-control", {"mode": "timeout-control"}),
    ("hh2-workspace-1", {"hh": "hh2", "mode": "compile"}),
    ("hh2-workspace-2", {"hh": "hh2", "mode": "compile"}),
    ("hh2-workspace-3", {"hh": "hh2", "mode": "compile"}),
    ("hh3-workspace-1", {}),
    ("hh3-workspace-2", {}),
    ("hh3-workspace-3", {}),
    ("hh3-driven-preserve-1", {"mode": "driven"}),
    ("hh3-driven-preserve-2", {"mode": "driven"}),
    ("hh3-driven-preserve-3", {"mode": "driven"}),
    ("hh3-fixed-precompiled", {"variant": "fixed"}),
    ("hh3-fixed-driven", {"variant": "fixed", "mode": "driven"}),
    ("hh3-tests", {"mode": "test"}),
    ("negative-hh2-cache", {"hh": "hh2", "mode": "compile", "cache": False}),
    ("negative-hh3-cache", {"mode": "compile", "cache": False}),
    ("negative-build-info", {"mode": "missing-build-info"}),
    ("negative-home-exec", {"mode": "compile", "cache_location": "home"}),
    ("trace-hh2-native", {"hh": "hh2", "mode": "compile", "trace_compiler": True}),
    ("trace-hh3-native", {"trace_compiler": True}),
]
parser = argparse.ArgumentParser()
parser.add_argument("--prefix", default="repro-")
args = parser.parse_args()
for original_name, options in jobs:
    name = args.prefix + original_name
    if (ROOT / "evidence" / (name + ".json")).exists():
        print(name, "existing record, skipped", flush=True)
        continue
    result = trial(name, **options)
    print(json.dumps({"name": name, "error": result.get("error"), "guard": result.get("guard"), "commands": [(x["label"], x["exit"], x["seconds"]) for x in result["commands"]], "removed": result.get("container_removed")}), flush=True)
