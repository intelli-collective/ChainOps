"""Compare detector multisets using stable semantic finding fields, retaining multiplicity."""
import argparse
import json
import pathlib


def normalize_value(value):
    if isinstance(value, dict):
        return {key: normalize_value(item) for key, item in value.items()}
    if isinstance(value, list):
        return [normalize_value(item) for item in value]
    if isinstance(value, str):
        return value.replace("/workspace/project/", "")
    return value


def findings(path):
    data = json.loads(pathlib.Path(path).read_text())
    assert data["success"] is True, data.get("error")
    detectors = data["results"]["detectors"]
    # Detector IDs and rendered Markdown are not used as identity. The comparison
    # retains the description and complete element trees, including all mappings.
    semantic = [normalize_value({key: detector[key] for key in ["check", "impact", "confidence", "description", "elements"]}) for detector in detectors]
    return sorted(json.dumps(item, sort_keys=True) for item in semantic)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("first")
    parser.add_argument("second")
    args = parser.parse_args()
    left, right = findings(args.first), findings(args.second)
    print(json.dumps({"equivalent": left == right, "counts": [len(left), len(right)], "only_first": [x for x in left if x not in right], "only_second": [x for x in right if x not in left]}, indent=2))
    raise SystemExit(0 if left == right else 1)
