"""Restore curated recorded outputs for analysis; this does not execute experiments."""
import pathlib
import shutil

root = pathlib.Path(__file__).resolve().parent
source = root / "evidence/observations"
target = root / "evidence/raw"
for path in source.rglob("*.txt"):
    relative = path.relative_to(source)
    destination = target / relative.parent / relative.name.removesuffix(".txt")
    if relative.parent == pathlib.Path("."):
        destination = destination.with_suffix(".log")
    if not destination.exists():
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, destination)
print("Recorded evidence restored without overwriting existing runtime outputs")
