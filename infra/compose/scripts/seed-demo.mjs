import { spawn } from "node:child_process";
import console from "node:console";
import process, { stdin, stderr } from "node:process";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { fileURLToPath, URL } from "node:url";

export function readHiddenPassword(input = stdin, notice = stderr) {
  const muted = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  const prompt = createInterface({ input, output: muted, terminal: true, historySize: 0 });
  return new Promise((resolve, reject) => {
    notice.write("Local demo password: ");
    prompt.once("close", () => {
      notice.write("\n");
      reject(new Error("Demo password input closed."));
    });
    prompt.on("SIGINT", () => prompt.close());
    prompt.question("", (password) => {
      resolve(password);
      prompt.close();
    });
  });
}

async function main() {
  const advance = process.argv.length === 3 && process.argv[2] === "--advance-run";
  if (process.argv.length !== 2 && !advance) throw new Error("Invalid demo seed arguments.");
  // Absent host settings are resolved by Compose. Explicit refusals must win even
  // if the development overlay or existing app container uses another value.
  for (const [name, expected] of [
    ["NODE_ENV", "development"],
    ["CHAINOPS_INSTALL_PROFILE", "local"],
  ]) {
    if (process.env[name] !== undefined && process.env[name] !== expected) {
      throw new Error(`Invalid demo seed config: ${name}`);
    }
  }
  const password = stdin.isTTY ? await readHiddenPassword() : undefined;
  const child = spawn(
    "docker",
    [
      "compose",
      "--env-file",
      ".env",
      "-f",
      "infra/compose/compose.yaml",
      "-f",
      "infra/compose/compose.dev.yaml",
      "run",
      "--rm",
      "--no-deps",
      "--pull",
      "never",
      "-T",
      ...(advance ? ["-e", "CHAINOPS_DEMO_RUN_ACTION=advance"] : []),
      "demo-seed",
    ],
    {
      cwd: fileURLToPath(new URL("../../../", import.meta.url)),
      stdio: [password === undefined ? "inherit" : "pipe", "inherit", "inherit"],
    },
  );
  if (child.stdin) {
    // Docker can refuse before reading stdin. Its exit status is authoritative.
    child.stdin.on("error", () => {});
    child.stdin.end(`${password}\n`);
  }
  process.exitCode = await new Promise((resolve, reject) => {
    child.once("error", () => reject(new Error("Could not start Docker Compose.")));
    child.once("close", (status) => resolve(status ?? 1));
  });
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Demo seed launcher failed.");
    process.exitCode = 1;
  }
}
