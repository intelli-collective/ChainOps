"""Validate observed outputs; never infer PASS from process exit alone."""
import collections
import json
import pathlib
import statistics
from compare import findings

root = pathlib.Path(__file__).resolve().parent
raw = root / "evidence/raw"
records = {p.stem: json.loads(p.read_text()) for p in (root / "evidence").glob("*.json") if isinstance(json.loads(p.read_text()), dict) and "commands" in json.loads(p.read_text())}
summary = {"timings_seconds": {}, "comparisons": {}, "no_recompile": {}, "negative_controls": {}, "native_traces": {}}
for prefix, label, key in [("hh2-workspace-", "compile", "hh2_compile"), ("hh3-workspace-", "compile", "hh3_compile"), ("hh3-workspace-", "slither", "slither_precompiled"), ("hh3-driven-preserve-", "slither", "slither_driven_skip_clean")]:
    values = [next(x["seconds"] for x in records[prefix+str(n)]["commands"] if x["label"] == label) for n in [1, 2, 3]]
    summary["timings_seconds"][key] = {"n": 3, "values": values, "median": statistics.median(values), "min": min(values), "max": max(values)}
for name, first, second in [(f"default-{n}", f"hh3-driven-preserve-{n}", f"hh3-workspace-{n}") for n in [1, 2, 3]] + [("fixed", "hh3-fixed-driven", "hh3-fixed-precompiled"), ("trace_control", "hh3-workspace-1", "trace-hh3-native")]:
    left, right = findings(raw / first / "slither.json"), findings(raw / second / "slither.json")
    assert left == right, name
    data = json.loads((raw / first / "slither.json").read_text())
    summary["comparisons"][name] = {"equivalent": True, "count": len(left), "detectors": dict(collections.Counter(x["check"] for x in data["results"]["detectors"]))}
for name in ["hh3-workspace-1", "hh3-workspace-2", "hh3-workspace-3", "hh3-fixed-precompiled", "trace-hh3-native"]:
    path = raw / name
    unchanged = (path / "artifacts-before.txt").read_bytes() == (path / "artifacts-after.txt").read_bytes()
    commands = (path / "hardhat-invocations.log").read_text().splitlines()
    assert unchanged and commands == ["console --no-compile"], name
    assert not (path / "compiler-wrapper-invocations.log").exists(), name
    calls = [json.loads(x) for x in (path / "python-api.jsonl").read_text().splitlines()]
    assert all(x["function"] == "<module>" for x in calls), name
    summary["no_recompile"][name] = {"artifact_hashes_unchanged": unchanged, "hardhat_commands": commands, "solc_select_calls": sorted(set(x["function"] for x in calls)), "compiler_wrapper_calls": 0}
for name, label in [("negative-hh2-cache", "compile"), ("negative-hh3-cache", "compile"), ("negative-build-info", "slither"), ("negative-home-exec", "compile"), ("hh3-driven-1", "slither")]:
    item = next(x for x in records[name]["commands"] if x["label"] == label)
    assert item["exit"] == 1, name
    summary["negative_controls"][name] = {"exit": item["exit"], "seconds": item["seconds"]}
for name in ["trace-hh2-native", "trace-hh3-native"]:
    events = [json.loads(x) for x in (raw / name / "node-childprocess.jsonl").read_text().splitlines()]
    native = [x for x in events if "--standard-json" in x["args"]]
    assert len(native) == 1 and "/linux-amd64/solc-linux-amd64-v0.8.31" in native[0]["file"], name
    summary["native_traces"][name] = native
summary["timeout"] = {key: records["timeout-control-v2"][key] for key in ["commands", "timeout_removed", "container_removed"]}
assert summary["timeout"]["timeout_removed"] and "TIMEOUT-CONTROL-STARTED" in (raw / "timeout-control-v2-timeout.log").read_text()
assert all(record["container_removed"] for record in records.values())
samples = [sample for record in records.values() for sample in record.get("storage_samples", [])]
summary["storage"] = {"minimum_sampled_host_free_bytes": min(x["host_free_bytes"] for x in samples), "maximum_sampled_workspace_bytes": max(x.get("workspace_bytes") or 0 for x in samples), "limits_enforced_by_cgroup": "NOT VERIFIED"}
summary["recorded_trials"] = len(records)
(root / "evidence/summary.json").write_text(json.dumps(summary, indent=2)+"\n")
print(json.dumps(summary, indent=2))
