// Module boundaries (ADR-001 rule 9), signer entry point (ADR-017 rule 1) and the
// dangerouslySetInnerHTML ban (ADR-021 rule 5).
import { fileURLToPath, URL } from "node:url";
import boundaries from "eslint-plugin-boundaries";

const resolver = fileURLToPath(new URL("./ts-js-resolver.cjs", import.meta.url));

const SOURCES = ["**/*.{ts,tsx,js,jsx,mjs,cjs}"];
const SIGNER_HANDLER = "apps/api/src/modules/m2-deployment/jobs/submit-deployment.handler.ts";
const SIGNER_MESSAGE = "Only the M2 deployment submit handler may import the signer (ADR-017).";

// Order matters: the first matching element wins.
const elements = [
  { type: "api-signer", pattern: "apps/api/src/modules/m1-pipeline/signer-internal" },
  { type: "api-public", pattern: "apps/api/src/modules/*/public", capture: ["module"] },
  { type: "api-module", pattern: "apps/api/src/modules/*", capture: ["module"] },
  { type: "api", pattern: "apps/api" },
  { type: "web", pattern: "apps/web" },
  { type: "contracts", pattern: "packages/contracts" },
  { type: "api-client", pattern: "packages/api-client" },
];

const element = (type, captured) => ({ element: captured ? { type, captured } : { type } });
const fromModule = { element: { types: ["api-module", "api-public"] } };
const sameModule = { module: "{{ from.element.captured.module }}" };

const policies = [
  {
    from: fromModule,
    disallow: { to: element("api-module") },
    message: "Import another module only through its public/ folder (ADR-001 rule 9).",
  },
  { from: fromModule, allow: { to: element("api-module", sameModule) } },
  { disallow: { to: element("api-signer") }, message: SIGNER_MESSAGE },
  {
    from: element("api-module", { module: "m1-pipeline" }),
    allow: { to: element("api-signer") },
  },
  {
    from: element("web"),
    disallow: { to: { element: { types: ["api", "api-module", "api-public", "api-signer"] } } },
    message: "apps/web must not import apps/api; use packages/contracts or packages/api-client.",
  },
  {
    from: element("contracts"),
    disallow: {
      to: { element: { types: ["api", "api-module", "api-public", "api-signer", "web"] } },
    },
    message: "packages/contracts imports nothing from apps/*.",
  },
];

const HTML_BAN = {
  selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
  message: "dangerouslySetInnerHTML is banned (ADR-021 rule 5).",
};

// no-restricted-imports does not look at import(), so the signer needs its own selectors.
// "." stands for "/", which esquery cannot take inside a regular expression.
const SIGNER_SPECIFIER = "/^@chainops.m1.signer-internal/";
const SIGNER_DYNAMIC_BANS = [
  `ImportExpression > Literal[value=${SIGNER_SPECIFIER}]`,
  `ImportExpression > TemplateLiteral > TemplateElement[value.cooked=${SIGNER_SPECIFIER}]`,
].map((selector) => ({ selector, message: SIGNER_MESSAGE }));

/**
 * @param {string} rootDir absolute path of the repository root
 */
export function boundariesConfig(rootDir) {
  const restrictSigner = {
    patterns: [{ group: ["@chainops/m1/signer-internal*"], message: SIGNER_MESSAGE }],
  };
  const restrictApps = (...names) => ({
    patterns: [
      ...restrictSigner.patterns,
      { group: names.flatMap((name) => [name, `${name}/*`]), message: "Do not import apps here." },
    ],
  });

  return [
    {
      files: SOURCES,
      plugins: { boundaries },
      settings: {
        "boundaries/root-path": rootDir,
        "boundaries/elements": elements,
        "import/resolver": { [resolver]: {}, node: {} },
      },
      rules: {
        "boundaries/dependencies": ["error", { default: "allow", policies }],
        "no-restricted-imports": ["error", restrictSigner],
        "no-restricted-syntax": ["error", HTML_BAN, ...SIGNER_DYNAMIC_BANS],
      },
    },
    {
      files: ["apps/web/**"],
      rules: { "no-restricted-imports": ["error", restrictApps("@chainops/api")] },
    },
    {
      files: ["packages/contracts/**"],
      rules: {
        "no-restricted-imports": ["error", restrictApps("@chainops/api", "@chainops/web")],
      },
    },
    {
      // The one allowed signer caller: lift both signer restrictions for this file only.
      files: [SIGNER_HANDLER],
      rules: {
        "no-restricted-imports": "off",
        "no-restricted-syntax": ["error", HTML_BAN],
        "boundaries/dependencies": [
          "error",
          {
            default: "allow",
            policies: [
              ...policies,
              {
                from: element("api-module", { module: "m2-deployment" }),
                allow: { to: element("api-signer") },
              },
            ],
          },
        ],
      },
    },
  ];
}
