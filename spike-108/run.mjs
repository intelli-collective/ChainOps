// SP-08: what can a Build-stage container reach on this laptop? Needs the `pnpm dev` stack running.
import { execFileSync } from "node:child_process";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" }).trim();
const ipOf = (name) =>
  Object.values(JSON.parse(docker("inspect", name))[0].NetworkSettings.Networks)[0].IPAddress;
const lan =
  Object.values(os.networkInterfaces())
    .flat()
    .find((i) => i.family === "IPv4" && !i.internal && !i.address.startsWith("172."))?.address ??
  "127.0.0.1";

// Control: a host listener on all interfaces, closed when the probe ends.
const server = net.createServer((s) => s.end());
await new Promise((done) => server.listen(0, "0.0.0.0", done));

const extra = [
  ["postgres by name", "postgres", 5432],
  ["postgres container ip", ipOf("chainops-postgres-1"), 5432],
  ["api container ip", ipOf("chainops-api-1"), 3001],
  ["hardhat-node by name", "hardhat-node", 8545],
  ["hardhat-node container ip", ipOf("chainops-hardhat-node-1"), 8545],
  ["worker container ip", ipOf("chainops-worker-1"), 3002],
  ["socket proxy by name", "run-docker-proxy", 2375],
  ["socket proxy container ip", ipOf("chainops-run-docker-proxy-1"), 2375],
  [
    "control: host listener via host.docker.internal",
    "host.docker.internal",
    server.address().port,
  ],
];
console.log(
  docker("info", "--format", "{{.OperatingSystem}} | {{.ServerVersion}} | {{.Architecture}}"),
);
console.log(docker("port", "chainops-postgres-1"));

const child = spawn(
  "docker",
  [
    "run",
    "--rm",
    "--network",
    "chainops_runner-control",
    "-v",
    `${path.resolve(import.meta.dirname)}:/w:ro`,
    "-e",
    "IMG=chainops-dev:local",
    "-e",
    `LAN=${lan}`,
    "-e",
    `CTRL=${server.address().port}`,
    "-e",
    `EXTRA=${JSON.stringify(extra)}`,
    "chainops-dev:local",
    "node",
    "/w/driver.cjs",
  ],
  { stdio: ["ignore", "pipe", "inherit"] },
);
child.stdout
  .setEncoding("utf8")
  .on("data", (t) => process.stdout.write(t.replaceAll(lan, "<LAN_IP>")));
child.on("close", (code) => {
  server.close();
  process.exitCode = code ?? 1;
});
