"""Operator-only refresh of the curated, hash-pinned upstream compiler metadata."""
import json
import argparse
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "https://binaries.soliditylang.org"


def refresh(metadata_base=BASE):
    lists = {}
    for platform in ("linux-amd64", "wasm"):
        with urllib.request.urlopen(f"{metadata_base}/{platform}/list.json", timeout=60) as response:
            lists[platform] = json.load(response)
    native = lists["linux-amd64"]
    versions = sorted(
        {v for v in native["releases"] if v.startswith("0.8.") and int(v.split(".")[2]) >= 20}
        | {native["latestRelease"]},
        key=lambda v: tuple(map(int, v.split("."))),
    )
    pinned = {"source": BASE, "metadataSource": metadata_base, "versions": versions, "platforms": {}}
    for platform, upstream in lists.items():
        releases = {v: upstream["releases"][v] for v in versions}
        builds = [b for b in upstream["builds"] if b["path"] in releases.values()]
        if len(builds) != len(versions):
            raise ValueError("Incomplete curated compiler metadata")
        pinned["platforms"][platform] = {
            "builds": builds, "releases": releases, "latestRelease": native["latestRelease"]
        }
    (ROOT / "compilers.lock.json").write_text(json.dumps(pinned, indent=2) + "\n", encoding="utf-8")
    print("Pinned curated compiler versions:", ", ".join(versions))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--metadata-base", default=BASE)
    refresh(parser.parse_args().metadata_base)
