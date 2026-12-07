"""Executed inside a trusted trial; records versions/settings without loading config."""
import json
import pathlib

root = pathlib.Path("/workspace/project")
records = []
for path in (root / "artifacts/build-info").glob("*.json"):
    data = json.loads(path.read_text())
    if "input" in data:
        records.append({"file": path.name, "format": data.get("_format"), "solcVersion": data.get("solcVersion"), "solcLongVersion": data.get("solcLongVersion"), "settings": data["input"]["settings"], "sources": sorted(data["input"]["sources"])})
print(json.dumps({"hardhat_versions": {name: json.loads(pathlib.Path(f"/opt/fixtures/{name}/node_modules/hardhat/package.json").read_text())["version"] for name in ["hh2", "hh3"]}, "build_info": records}, indent=2))
