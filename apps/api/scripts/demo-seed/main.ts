import { stdin } from "node:process";
import { DemoSeedConfigError, loadDemoSeedConfig } from "./config.js";
import { demoSeedExtensions } from "./extensions.js";
import { DemoSeedError, seedDemoDatabase } from "./provision.js";
import { advanceDemoRunStep } from "../../test/support/m1/demo-runs.js";

async function readPassword(input: AsyncIterable<Buffer>): Promise<string> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of input) {
    bytes += chunk.length;
    if (bytes > 514) throw new DemoSeedError("Expected one demo password on stdin.");
    chunks.push(chunk);
  }
  let password: string;
  try {
    password = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  } catch {
    throw new DemoSeedError("Expected a UTF-8 demo password on stdin.");
  }
  password = password.replace(/\r?\n$/, "");
  if (!password || /[\r\n\0]/.test(password)) {
    throw new DemoSeedError("Expected one demo password on stdin.");
  }
  return password;
}

export async function runDemoSeed(env: NodeJS.ProcessEnv, input: AsyncIterable<Buffer>) {
  const { databaseUrl } = loadDemoSeedConfig(env);
  const action = env.CHAINOPS_DEMO_RUN_ACTION ?? "";
  if (action !== "" && action !== "advance") throw new DemoSeedError("Invalid demo run action.");
  return seedDemoDatabase(databaseUrl, await readPassword(input), [
    ...demoSeedExtensions,
    ...(action === "advance" ? [advanceDemoRunStep()] : []),
  ]);
}

if (import.meta.main) {
  try {
    console.log(await runDemoSeed(process.env, stdin as AsyncIterable<Buffer>));
  } catch (error) {
    // Driver exceptions can contain SQL arguments or connection details.
    console.error(
      error instanceof DemoSeedError || error instanceof DemoSeedConfigError
        ? error.message
        : "Demo seed failed. Check that the local database is running and migrated.",
    );
    process.exitCode = 1;
  }
}
