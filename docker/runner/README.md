# Node 24 runner (#96)

Build context is this directory:

```sh
docker buildx build --platform linux/amd64 --load -f docker/runner/node24/Dockerfile \
  -t chainops-runner:local-node24 docker/runner
python3 docker/runner/test/smoke.py chainops-runner:local-node24
```

This PR builds/tests amd64 without publishing an image. The dedicated workflow
also runs monthly. Arm64 awaits SP-05b/#123; other Node majors are #110. Runtime
containers still use ADR-015's complete hardening specification (#173), never
host binds or a Docker socket. Hosted cgroup/rootless checks remain SP-02.

The default base is the digest-pinned Node 24.23.0 Bookworm image verified in
SP-05a. Python 3.11 is a distro virtualenv. Slither 0.11.6 and its complete
47-package wheel closure are pinned with `pip --require-hashes`; the locks derive
from the accepted SP-05a revision
`647e34d211b97342042c031abd022ad3a4506d2c`. Dependency metadata is reused, not the
experimental harness, downloader hooks or experimental security exceptions.
The two npm locks pin Hardhat 2.30.0 and 3.24.0 and their transitive dependencies.
Tools are root-owned and not writable by `runner` (UID/GID 10001).

The Slither wrapper calls its virtualenv executable directly. The virtualenv's
bin directory is not on PATH, so its transitive `solc-select`/`solc` executables
are not offered as runner commands. Slither uses `--hardhat-ignore-compile` and
the repository's existing build-info. CI verifies known ChainVault findings,
unchanged artifacts and an empty/nonexistent `$HOME/.solc-select/artifacts`.
Repository execution uses its local Hardhat dependency, not a substituted global
compiler. The image's two pinned installations support cache preparation/tests;
normal Build installs the target repository's own locked dependencies.

`compilers.lock.json` captures official native amd64/WASM metadata. The curated
set is 0.8.20 through 0.8.39 plus latest release 0.9.0 at this revision. The real
Hardhat downloaders populate v2/v3 caches, without patched download/verification
code. Every downloaded binary is also checked against the committed upstream
SHA-256. The pristine cache and its SHA-256 manifest are root-owned/read-only.

Every stage must be executed as runner through `/usr/local/bin/chainops-stage`.
It replaces `/workspace/.cache` with a fresh pristine copy, permits downloader
lock/list writes on that copy, checks exact file inventory/no symlinks, and runs
`sha256sum -c` against the immutable manifest before executing the stage command.
It fixes XDG_CACHE_HOME to that executable workspace path and HOME to the writable
`/home/runner` tmpfs. An integrity failure exits **70** with an **Execution error**
diagnostic and never executes the command. `chainops-verify-cache` exposes the
same verification gate for the tampered-copy test; it never refreshes a bad copy.
Both wrappers run Python with `-I`, so nothing an earlier stage wrote to `$HOME`
(a `usercustomize.py`, for example) is loaded by the cache check.

The RunSandbox/stage implementation (#226 and stage tickets) must invoke this
wrapper for every stage and map exit 70 to run outcome `execution_error`. This
image PR does not wire the executor's current stub stages or claim hostile
Hardhat-config integrity (SP-09). The image's default command stays under tini/sleep, but the run container spec replaces it with a
reaping `sh` loop (ADR-015 r4.1);
stages are controlled exec calls. It must have a runner-owned workspace volume
and writable noexec tmpfs at `/tmp` and `/home/runner`, as in #173.

The smoke suite uses the tracked ChainVault source without host mounts, with
network disabled and a read-only root. It compiles HH2/HH3, probes every curated
native version plus WASM, checks Slither, tampers a cache, checks a symlinked
entry, and verifies fresh copies recover the original bytes. It executes only
trusted fixtures, not hostile repositories. It does not establish production
CPU/memory enforcement, disk quotas or network egress isolation.

To propose a compiler refresh, run `python3 docker/runner/scripts/update-compilers.py`.
If the primary metadata site refuses a local request, the official Solidity
repository mirror is available via `--metadata-base
https://raw.githubusercontent.com/ethereum/solc-bin/gh-pages`. Review the changed
hashes and rerun the full runner workflow before accepting the refresh. Python,
npm and base-image updates are likewise explicit reviewed lock/digest changes;
monthly CI rebuilds do not silently update the pinned tools.
