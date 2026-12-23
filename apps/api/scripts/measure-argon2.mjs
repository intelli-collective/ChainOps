// Times password hashing with the ADR-019 rule 4.1 parameters (#78, SP-11). Not part of the product.
// Run on the machine to be measured, after a build: `pnpm --filter @chainops/api build` then
// `node apps/api/scripts/measure-argon2.mjs [runs]`. Prints milliseconds only; no password is real.
import console from "node:console";
import { performance } from "node:perf_hooks";
import process from "node:process";

const { hashPassword, ARGON2ID_PARAMETERS } =
  await import("../dist/modules/m5-platform/application/password-hashing.js");

const runs = Number(process.argv[2] ?? 20);
const samples = [];
await hashPassword("<WARM_UP_PASSWORD>1!"); // first call loads the native module
for (let i = 0; i < runs; i++) {
  const start = performance.now();
  await hashPassword(`<TEST_PASSWORD_${i}>1!`);
  samples.push(performance.now() - start);
}
samples.sort((a, b) => a - b);
const at = (q) => samples[Math.min(samples.length - 1, Math.floor(q * samples.length))].toFixed(0);
console.log(
  JSON.stringify({
    parameters: ARGON2ID_PARAMETERS,
    runs,
    medianMs: at(0.5),
    p95Ms: at(0.95),
    maxMs: at(1),
  }),
);
