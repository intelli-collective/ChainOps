import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // SWC emits the decorator metadata that NestJS dependency injection needs (ADR-010 rule 1).
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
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
