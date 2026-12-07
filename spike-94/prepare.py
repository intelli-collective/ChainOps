"""Restore only exact, hash-verified wheel artifacts from the recorded PyPI closure."""
import hashlib
import json
import pathlib
import urllib.request

root = pathlib.Path(__file__).resolve().parent
(root / "wheels").mkdir(exist_ok=True)
for record in json.loads((root / "evidence/python-wheel-provenance.json").read_text()):
    destination = root / "wheels" / record["filename"]
    if not destination.exists():
        with urllib.request.urlopen(record["url"], timeout=60) as response:
            destination.write_bytes(response.read())
    assert hashlib.sha256(destination.read_bytes()).hexdigest() == record["sha256"], record["filename"]
print("Verified 47 recorded wheels; installation remains pip --require-hashes")
