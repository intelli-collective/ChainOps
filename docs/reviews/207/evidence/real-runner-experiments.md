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

Not yet repeated on this image: balanced `slither-disable` comments with and without `--show-ignored-findings` (E3 here used an unbalanced `disable-start`, which Slither reports as a tool error), and a forged zero-contract build output (an empty project produces no build-info, which fails closed). Earlier scratch-image probes (same pinned lock, not the runner image) showed that a build-info with no contracts gives exit 0, `success: true`, `results: {}`; this must be confirmed on the runner image.
