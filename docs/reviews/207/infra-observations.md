# Infrastructure observations from #207 (outside its scope)

Recorded 18 Dec 2026 for the lead. No change is proposed inside #207.

## Compiler cache copy per stage
Each `chainops-stage` call copies the pinned compiler cache (about 1.4 GB, 21 compiler versions) into the run workspace (`docker/runner/scripts/chainops-stage`, ADR-015 r2.5 integrity design). `smoke.py` calls it about 10 times; a 14-stage experiment run wrote roughly 9 GB of virtual-disk growth on Docker Desktop with WSL2. The WSL data disk file only grows; freed blocks are not returned to Windows until it is compacted manually.

## Why it matters
- Local runs and runner tests can fill a developer disk quickly (it did, three times on 16 to 18 Dec, which also broke the Docker CLI).
- A hosted install pays the same copy cost on every stage.

## Options (not evaluated, no decision)
- Copy only the compiler versions a stage needs, or use a read-only bind of the verified cache plus a per-stage hash check.
- Use a cheaper copy mode such as reflinks or an overlay with a read-only lower layer, if the integrity check can still detect tampering.
- Document a periodic compaction step in the local setup guide.
Any change touches the sandbox design (R9, ADR-015) and needs the lead.

## Also seen
Importing the compiled api from a Windows-mounted drive (`/mnt/e`) took 90 to 360 s per process, which made app-boot tests exceed the default 10 s hook limit. On the Linux filesystem the full unit suite runs in 51 s. The local setup guide could say: keep the repository on the WSL filesystem.
