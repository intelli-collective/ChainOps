# SP-05a scratch experiment — #94

Disposable experiment only. This branch must never be merged into main. The
documentation PR references the exact evidence revision. No image is published.

## Prerequisites and provenance

Native Linux amd64, Docker supporting the recorded hardening, Python 3, Internet
access for preparation, and about 5 GiB additional free storage are needed. These
measurements used rootless Docker with VFS. Full cgroup limit enforcement is
NOT VERIFIED; trusted fixtures, serial execution, external deadlines and storage
guards bound this experiment. Do not use this harness on untrusted repositories.

`requirements.lock` pins 47 packages with SHA-256 hashes. The complete selected
wheel metadata, official PyPI URLs and hashes are in
`evidence/python-wheel-provenance.json`. The allowed transitive solc-select 1.2.0
package is imported by crytic-compile; it must not manage any compiler here.
Fixture npm locks pin Hardhat 2.30.0 and 3.24.0. The official Node 24.23.0 amd64
digest is in `Dockerfile`. Compiler downloads use the actual Hardhat downloaders.
Only Solidity 0.8.31 is warmed and tested; this is not the full ADR curated set.

## Build and execute fresh experiments

Run from the repository root in a new worktree at the referenced scratch SHA:

```sh
python3 spike-94/prepare.py
docker build --platform linux/amd64 \
  --secret id=proxy_ca,src="${CODEX_PROXY_CERT:-/etc/ssl/certs/ca-certificates.crt}" \
  -t chainops-sp05a-94:experiment spike-94
python3 spike-94/run.py review-timeout --mode timeout-control
python3 spike-94/run.py review-hh2 --hh hh2 --mode compile
python3 spike-94/run.py review-precompiled
python3 spike-94/run.py review-driven --mode driven
python3 spike-94/compare.py \
  spike-94/evidence/raw/review-precompiled/slither.json \
  spike-94/evidence/raw/review-driven/slither.json
python3 spike-94/run.py review-fixed-precompiled --variant fixed
python3 spike-94/run.py review-fixed-driven --variant fixed --mode driven
python3 spike-94/run.py review-home --cache-location home --mode compile
python3 spike-94/run.py review-empty-cache --empty-cache --mode compile
python3 spike-94/run.py review-missing-info --mode missing-build-info
python3 spike-94/run.py review-native --trace-compiler
python3 spike-94/run.py review-provenance --mode provenance
```

The secret supplies a CA file during preparation only. It is not copied into an
image layer. Preserve platform proxy and TLS configuration. For a full serial
matrix use `python3 spike-94/matrix.py --prefix review-full-`. Existing records
are explicitly skipped, so choose a new prefix for a new execution. No command
fetches missing executables at runtime. Fixtures come only from `fixtures/`.

Each trial creates its own named workspace volume and compiler-cache copy at
`/workspace/compiler-cache/hardhat-nodejs`; HOME and /tmp remain noexec tmpfs.
It uses network none, UID 10001, a read-only root, dropped capabilities,
no-new-privileges and default seccomp. Runtime inspection and process evidence
are saved. The image cache is never modified. Docker create/start/inspect/exec
and cleanup use the local daemon; the socket never enters the run container.

`run.py` enforces a 600-second exec deadline, 1800-second trial deadline, a
1-GiB host-free-space threshold and a 3-GiB observed workspace threshold. Timeout
and guard paths remove the container with force; finally also removes the named
volume. This is external monitoring, not kernel CPU/memory/PID/disk enforcement.
The timeout control prints a start marker, times out at two seconds and verifies
that Docker can no longer inspect the container. Storage polling is every two
seconds. Container startup itself has a 30-second client timeout.

Positive Slither scans exit 255 because findings exist; assess `success: true`
and detector content, not a zero exit alone. `driven` uses upstream `--skip-clean`
to retain the warmed cache while Slither still forces compilation. For the
observed default-clean failure use `--mode driven-default`. HOME-cache native
execution fails under noexec; do not remove noexec or enable a writable root.

The Python profile observes solc-select calls without modifying its package.
An optional Node child-process audit forwards the original APIs and records
native compiler executions. Diagnostic trace trials are excluded from timings.
The PATH audit wrapper forwards the local Hardhat executable and records only
its arguments. The no-recompile proof also compares artifact hashes before/after.

## Recorded evidence versus fresh reproduction

`evidence/*.json` contains commands, exits, measured seconds, actual container
configuration, storage samples and cleanup status. `evidence/observations/`
preserves small outputs as text. Files ending `.json.txt` are the exact captured
JSON bytes; `.txt` logs have ANSI colors removed. No generated Solidity artifact,
compiler binary, wheel, cache or image archive is committed.

```sh
python3 spike-94/restore-evidence.py
python3 spike-94/analyze.py
```

Those two commands analyze recorded observations; they are not fresh experiment
execution. `summary.json` includes all 25 original trials, including qualification
failures. Only the three named successful repetitions per timing group are
benchmarked. Findings are compared as structured multisets retaining every
detector field, including IDs, full source mappings, Markdown and multiplicity;
only JSON key order and detector-array order are ignored. The same container
working directory is used throughout.

Image construction initially exhausted VFS disk through repeated filesystem
layers; only #94-specific build-cache IDs were reclaimed. A single installation
layer bounded disk use. A fixture-readability error, a guard parsing race on
container removal, and a profiler shutdown diagnostic were corrected before
the qualified matrix. Original observations remain in the evidence.

The final image digest, preparation/build timings, cache hashes and selected
compiler lists are recorded. Rebuilds may have different image digests because
Debian repositories and full compiler-list metadata are mutable. Exact Python,
npm and compiler identities/hashes remain recorded. No claim is made for
Windows/macOS Docker Desktop, arm64, physical laptop performance, production
sandbox-limit enforcement or a formally accepted ADR decision.
