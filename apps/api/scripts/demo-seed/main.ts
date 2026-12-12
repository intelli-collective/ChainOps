import { stdin } from "node:process";
import { loadDemoSeedConfig } from "./config.js";
import { DemoSeedError, seedDemoDatabase } from "./provision.js";

async function readPassword(): Promise<string> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of stdin as AsyncIterable<Buffer>) {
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

async function main(): Promise<void> {
  let databaseUrl: string;
  try {
    ({ databaseUrl } = loadDemoSeedConfig(process.env));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Invalid demo seed config.");
    process.exitCode = 1;
    return;
  }

  try {
    console.log(await seedDemoDatabase(databaseUrl, await readPassword()));
  } catch (error) {
    // Driver exceptions can contain SQL arguments or connection details.
    console.error(
      error instanceof DemoSeedError
        ? error.message
        : "Demo seed failed. Check that the local database is running and migrated.",
    );
    process.exitCode = 1;
  }
}

await main();
