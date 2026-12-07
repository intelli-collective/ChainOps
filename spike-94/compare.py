"""Compare detector multisets using stable semantic finding fields, retaining multiplicity."""
import argparse
import collections
import json
import pathlib


def findings(path):
    data = json.loads(pathlib.Path(path).read_text())
    assert data["success"] is True, data.get("error")
    detectors = data["results"]["detectors"]
    # Working directory is identical in both containers. No field needs to be
    # discarded: retain IDs, Markdown and full source mappings as well as semantic
    # identity. Only object key order and detector array order are irrelevant.
    return sorted(json.dumps(item, sort_keys=True) for item in detectors)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("first")
    parser.add_argument("second")
    args = parser.parse_args()
    left, right = findings(args.first), findings(args.second)
    print(json.dumps({"equivalent": left == right, "counts": [len(left), len(right)], "only_first": list((collections.Counter(left)-collections.Counter(right)).elements()), "only_second": list((collections.Counter(right)-collections.Counter(left)).elements())}, indent=2))
    raise SystemExit(0 if left == right else 1)
