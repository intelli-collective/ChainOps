// Shared ESLint preset: typescript-eslint type-aware rules (ADR-001 rules 7-8) and boundaries.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import { boundariesConfig } from "./eslint.boundaries.js";

/**
 * @param {string} rootDir absolute path of the repository root
 */
export function chainopsConfig(rootDir) {
  const typeScript = ["**/*.{ts,tsx}"];
  return [
    {
      ignores: ["**/dist/**", "**/.next/**", "**/coverage/**", "packages/config/test/fixtures/**"],
    },
    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked.map((config) => ({ ...config, files: typeScript })),
    {
      files: typeScript,
      languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: rootDir } },
      rules: {
        "@typescript-eslint/no-floating-promises": "error",
        "@typescript-eslint/no-misused-promises": "error",
        "@typescript-eslint/no-explicit-any": "error",
        "@typescript-eslint/ban-ts-comment": "error",
        "@typescript-eslint/consistent-type-imports": "error",
      },
    },
    ...boundariesConfig(rootDir),
  ];
}
