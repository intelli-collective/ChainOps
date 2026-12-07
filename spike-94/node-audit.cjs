// Optional observation only: forward original child-process APIs unchanged.
const fs = require("node:fs");
const cp = require("node:child_process");
for (const method of ["spawn", "spawnSync", "execFile", "execFileSync"]) {
  const original = cp[method];
  cp[method] = function (file, ...rest) {
    fs.appendFileSync(
      "/workspace/out/node-childprocess.jsonl",
      JSON.stringify({ method, file, args: Array.isArray(rest[0]) ? rest[0] : [] }) + "\n",
    );
    return Reflect.apply(original, this, [file, ...rest]);
  };
}
require("node:module").syncBuiltinESMExports();
