# Slither 0.11.6 experiments on the real runner image (#207)

- Image: `sha256:15d16446f0f41b1f1fca28968acfe581dd31224056130e624eba220fed4ed78b` (`chainops-runner:207-unmodified`), Slither 0.11.6
- Fixture: ChainVault, 8 tracked files, content digest `2802b2ac924118e83dc7f12840244b5f2917a1e5331ab5e6b9b1c029a265a244`
- Two baseline runs byte-identical: same
- Run on 17 Dec 2026 with the smoke-test hardening flags (no network, read-only root, non-root user, dropped capabilities).
- These are experiments. No production argument list is changed by this file.

| Experiment | Flags (beyond `--hardhat-ignore-compile`) | Exit | success | Findings | Note |
|---|---|---|---|---|---|
| e1_base_a | `--hardhat-ignore-compile` | 255 | True | 8 {'High': 1, 'Informational': 4, 'Low': 1, 'Medium': 2} |  |
| e1_base_b | `--hardhat-ignore-compile` | 255 | True | 8 {'High': 1, 'Informational': 4, 'Low': 1, 'Medium': 2} |  |
| e2_repo_config_default | `--hardhat-ignore-compile` | 255 | True | 2 {'Informational': 2} |  |
| e2_repo_config_ignored | `--hardhat-ignore-compile --config-file /dev/null` | 255 | True | 8 {'High': 1, 'Informational': 4, 'Low': 1, 'Medium': 2} |  |
| e3_disable_default | `--hardhat-ignore-compile` | 255 | False | 0  | Consecutive slither-disable-starts without slither-disable-end in contracts/Escrow.sol#2 |
| e3_disable_show_ignored | `--hardhat-ignore-compile --show-ignored-findings` | 255 | False | 0  | Consecutive slither-disable-starts without slither-disable-end in contracts/Escrow.sol#2 |
| e4_approved_flags | `--hardhat-ignore-compile --config-file /dev/null --show-ignored-findings --fail-pedantic` | 255 | True | 8 {'High': 1, 'Informational': 4, 'Low': 1, 'Medium': 2} |  |
| e5_proposed_flags | `--hardhat-ignore-compile --config-file /dev/null --show-ignored-findings --fail-pedantic --compile-force-framework hardhat --json-types detectors,console` | 255 | True | 8 {'High': 1, 'Informational': 4, 'Low': 1, 'Medium': 2} | console: 3 contracts, 102 detectors, 8 results |
| e6_zero_contracts_approved | `--hardhat-ignore-compile --config-file /dev/null --show-ignored-findings --fail-pedantic` | 1 | - | -  | no build-info directory (nothing compiled); fails closed |
| e6_zero_contracts_proposed | `--hardhat-ignore-compile --config-file /dev/null --show-ignored-findings --fail-pedantic --compile-force-framework hardhat --json-types detectors,console` | 1 | - | -  | no build-info directory (nothing compiled); fails closed |
| e7_foundry_approved | `--hardhat-ignore-compile --config-file /dev/null --show-ignored-findings --fail-pedantic` | 1 | - | -  | forge not found (Foundry detected) |
| e7_foundry_proposed | `--hardhat-ignore-compile --config-file /dev/null --show-ignored-findings --fail-pedantic --compile-force-framework hardhat --json-types detectors,console` | 255 | True | 8 {'High': 1, 'Informational': 4, 'Low': 1, 'Medium': 2} | console: 3 contracts, 102 detectors, 8 results |
| e8_nested_from_root | `--hardhat-ignore-compile --config-file /dev/null --show-ignored-findings --fail-pedantic --compile-force-framework hardhat --json-types detectors,console` | 255 | True | 8 {'High': 1, 'Informational': 4, 'Low': 1, 'Medium': 2} | console: 3 contracts, 102 detectors, 8 results |

Nested project from repository root: paths `['packages/c/contracts/Escrow.sol', 'packages/c/contracts/Escrow.t.sol']`.

## Second run (18 Dec, same image `sha256:15d16446…ed78b`, one `chainops-stage` call, approved flags unless noted)
Balanced `slither-disable-start/end` and `slither-disable-next-line` comments were added to the ChainVault fixture, and a forged build-info with zero contracts was made. Command and script: `real-probe-2.py` in the author's notes; the output below was copied from the console (the script's JSON file was empty, so these lines are the record).

| Case | Flags | Exit | `success` | Findings |
|---|---|---|---|---|
| Balanced disable block, default | without `--show-ignored-findings` | 255 | true | **4** (8 without the comment) |
| Balanced disable block | with `--show-ignored-findings` | 255 | true | 8 |
| `disable-next-line`, default | without `--show-ignored-findings` | 255 | true | **5** |
| `disable-next-line` | with `--show-ignored-findings` | 255 | true | 8 |
| Forged zero-contract build-info | approved flags | **0** | true | `results: {}`, no `detectors` key |
| Forged zero-contract build-info | plus `--json-types detectors,console` | **0** | true | `results` has only `console`; console reads "analyzed (0 contracts with 102 detectors)" |

What this shows (experiment, not a guarantee):
- In-source suppression comments hide findings by default, and `--show-ignored-findings` restores all 8. The flag is what keeps a repository from silently dropping findings this way.
- A forged empty build-info makes Slither exit 0 with an empty result. M4's `readSlitherOutput` accepts exit 0 with `results: {}` as zero findings (it relies on that for a clean contract), so such a scan would be stored as **succeeded with zero findings**. Only the console summary (D5, OPEN) tells the two cases apart. The build-info is produced by the repository's own toolchain (ADR-015 accepts that the evidence describes what the repo's toolchain made), but the user-visible result would read "clean". This is a risk for the lead; it is not fixed in the baseline.
