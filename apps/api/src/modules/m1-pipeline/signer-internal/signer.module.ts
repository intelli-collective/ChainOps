// Registered only in the worker (ADR-017 rule 1.1): the API app has no CHAINOPS_WALLET_KEY, so
// this module cannot start there. The importer passes the M2, M4 and M5 modules it depends on.
import { type DynamicModule, Module, type ModuleMetadata } from "@nestjs/common";
import { PipelineModule } from "../pipeline.module.js";
import { WalletKeyEncryptionService } from "../infra/wallet-key-encryption.service.js";
import { SignerService } from "./signer.service.js";
import { SIGNER } from "./tokens.js";

@Module({})
export class SignerModule {
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return {
      module: SignerModule,
      imports: [PipelineModule, ...imports],
      providers: [
        WalletKeyEncryptionService,
        SignerService,
        { provide: SIGNER, useExisting: SignerService },
      ],
      exports: [SIGNER],
    };
  }
}
