// ChainVault fixture (T-P-017): one Escrow contract and one Solidity test, used by sandbox,
// Slither, deploy and e2e tests and as the demo repository. Hardhat 3.24 as in hardhat-node.
import { defineConfig } from "hardhat/config";

export default defineConfig({
  // ASSUMPTION: 0.8.31 is in the runner image's pre-warmed solc list (ADR-015 rule 2.1, latest
  // patch per 0.8.x minor, native arm64 from 0.8.31). If not, compile downloads solc and fails
  // offline; change this to a version from that list.
  solidity: "0.8.31",
});
