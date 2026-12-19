# Slither output fixture

`chainvault-slither-0.11.6.json` is the unedited `--json` output of Slither 0.11.6 for the
ChainVault fixture (`../chainvault`, 8 tracked files), produced inside the repository's runner image
`docker/runner/node24/Dockerfile` (image id `sha256:15d16446f0f41b1f1fca28968acfe581dd31224056130e624eba220fed4ed78b`,
built 2026-12-17 from unmodified sources).

Command (run through `chainops-stage` in `/workspace/hh3`, exit code 255 because findings exist):

    slither . --hardhat-ignore-compile --config-file /dev/null --show-ignored-findings --fail-pedantic --json <file>

Result: 8 findings (1 High, 2 Medium, 1 Low, 4 Informational), identical across two runs.
The `/workspace/...` paths are the sandbox paths. Because the project was `/workspace/hh3`, M4 reads the repository paths as `hh3/contracts/...`. The file was recorded without `--json-types`. No secrets are involved.
ASSUMPTION: regenerate this file when the pinned Slither version or the ChainVault fixture changes.
