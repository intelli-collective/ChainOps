"""Fixed-path per-stage cache boundary (ADR-015 r2.5). Exit 70 denotes Execution error."""
import hashlib
import os
import pathlib
import shutil
import stat
import subprocess
import sys

PRISTINE = pathlib.Path("/opt/chainops/compiler-cache")
CACHE = pathlib.Path("/workspace/.cache")
MANIFEST = pathlib.Path("/opt/chainops/compiler-cache.sha256")


def files_under(directory):
    if directory.is_symlink() or not directory.is_dir():
        raise ValueError("Invalid cache directory")
    paths = []
    for path in directory.rglob("*"):
        if path.is_symlink() or (not path.is_file() and not path.is_dir()):
            raise ValueError("Invalid cache entry")
        if path.is_file():
            paths.append(path.relative_to(directory).as_posix())
    return sorted(paths)


def make_manifest(pristine, manifest):
    entries = []
    for relative in files_under(pristine):
        digest = hashlib.sha256((pristine / relative).read_bytes()).hexdigest()
        entries.append(f"{digest}  {relative}\n")
    manifest.write_text("".join(entries), encoding="utf-8", newline="\n")


def verify(cache, manifest):
    entries = []
    for line in manifest.read_text(encoding="utf-8").splitlines():
        digest, relative = line.split("  ", 1)
        path = pathlib.PurePosixPath(relative)
        if len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest) or path.is_absolute() or ".." in path.parts:
            raise ValueError("Invalid manifest entry")
        entries.append(relative)
    if not entries or files_under(cache) != sorted(entries):
        raise ValueError("Compiler cache file set mismatch")
    # The immutable manifest stays outside the writable workspace.
    subprocess.run(["sha256sum", "--quiet", "-c", str(manifest.resolve())], cwd=cache, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def prepare(pristine, cache, manifest):
    # Never traverse a repository-supplied top-level cache link.
    if cache.is_symlink():
        cache.unlink()
    elif cache.exists():
        shutil.rmtree(cache)
    shutil.copytree(pristine, cache)
    # The image's pristine files are read-only; the copy must permit downloader lock/list writes.
    for path in [cache, *cache.rglob("*")]:
        path.chmod(path.stat().st_mode | stat.S_IWUSR)
    verify(cache, manifest)


def main():
    try:
        mode, *command = sys.argv[1:]
        if mode == "manifest":
            make_manifest(PRISTINE, MANIFEST)
            return
        if mode in ("prepare", "stage"):
            prepare(PRISTINE, CACHE, MANIFEST)
        elif mode != "verify":
            raise ValueError("Invalid cache operation")
        verify(CACHE, MANIFEST)
        if command:
            os.environ["XDG_CACHE_HOME"] = str(CACHE)
            os.environ["HOME"] = "/home/runner"
            os.execvp(command[0], command)
    except (OSError, ValueError, subprocess.SubprocessError):
        print("Execution error: compiler cache integrity check failed", file=sys.stderr)
        sys.exit(70)


if __name__ == "__main__":
    main()
