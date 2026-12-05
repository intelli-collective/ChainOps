import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // SWC emits the decorator metadata that NestJS dependency injection needs (ADR-010 rule 1).
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["src/**/*.spec.ts"], exclude: ["src/**/*.int.spec.ts"] },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["src/**/*.int.spec.ts"],
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
