// ADR-016 rules 1.2, 2.4: worker-only wallet-key encryption. Never imported by the api app.
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  buildKeyRing,
  decryptEnvelope,
  encryptEnvelope,
  type AadParts,
} from "./crypto/envelope-encryption.js";

@Injectable()
export class WalletKeyEncryptionService {
  private readonly keyRing: ReturnType<typeof buildKeyRing>;
  private readonly installId: string;

  constructor(config: ConfigService) {
    this.installId = config.getOrThrow<string>("CHAINOPS_INSTALL_ID");
    this.keyRing = buildKeyRing(
      config.getOrThrow<string>("CHAINOPS_WALLET_KEY"),
      config.get<string>("CHAINOPS_WALLET_KEY_PREVIOUS"),
    );
  }

  encrypt(aadParts: AadParts, plaintext: string | Uint8Array): string {
    return encryptEnvelope(this.keyRing, this.installId, "deployer-key", aadParts, plaintext);
  }

  decrypt(aadParts: AadParts, envelope: string): Buffer {
    return decryptEnvelope(this.keyRing, this.installId, "deployer-key", aadParts, envelope);
  }
}
