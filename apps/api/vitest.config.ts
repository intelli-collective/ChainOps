import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // SWC emits the decorator metadata that NestJS dependency injection needs (ADR-010 rule 1).
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    // Placeholders for the api config schema (ADR-009 rule 3, TST-07): an all-zero key and a
    // fixed UUID, never real values. Tests that start a worker add CHAINOPS_WALLET_KEY
    // themselves, because the api refuses it (CFG-04).
    env: {
      CHAINOPS_INSTALL_ID: "00000000-0000-4000-8000-000000000000",
      CHAINOPS_DATA_KEY: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
      DATABASE_URL: "postgresql://chainops_app:placeholder@127.0.0.1:5432/chainops",
      LOG_LEVEL: "error",
      CHAINOPS_LOG_FORMAT: "json",
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["{src,test}/**/*.spec.ts"],
          exclude: ["{src,test}/**/*.int.spec.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["{src,test}/**/*.int.spec.ts"],
          // One PostgreSQL container for the run, migrations applied once (T-P-012, ADR-010 rule 2).
          globalSetup: ["test/support/db/global-setup.ts"],
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
