// Conventional Commits with the team's types, scopes and ticket footer (ADR-030 rule 2).
import { hasRefsFooter } from "@chainops/config/commitlint-refs";

export default {
  extends: ["@commitlint/config-conventional"],
  plugins: [
    {
      rules: {
        "refs-footer": ({ raw }) => [
          hasRefsFooter(raw ?? ""),
          "commit message needs a 'Refs #<issue>' footer",
        ],
      },
    },
  ],
  rules: {
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "refactor",
        "test",
        "docs",
        "chore",
        "ci",
        "build",
        "perf",
        "style",
        "revert",
      ],
    ],
    "scope-enum": [
      2,
      "always",
      ["m1", "m2", "m3", "m4", "m5", "platform", "contracts", "web", "db", "infra", "docs", "deps"],
    ],
    "scope-empty": [2, "never"],
    "header-max-length": [2, "always", 72],
    "subject-case": [2, "always", "lower-case"],
    "subject-full-stop": [2, "never", "."],
    "refs-footer": [2, "always"],
  },
};
