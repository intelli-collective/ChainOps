// Restricted signer entry point (ADR-017 rule 1.2). Only the M2 submit handler may import it.
export { SignerModule } from "./signer.module.js";
export { SIGNER } from "./tokens.js";
