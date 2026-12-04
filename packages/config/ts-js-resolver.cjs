// Resolves relative NodeNext imports ("./x.js") to the TypeScript source, so the
// boundary rule can classify the target. Package imports are left to the node resolver.
const { existsSync, statSync } = require("node:fs");
const path = require("node:path");

exports.interfaceVersion = 2;

exports.resolve = (source, file) => {
  if (!source.startsWith(".")) return { found: false };
  const target = path.resolve(path.dirname(file), source);
  const stem = target.replace(/\.(m|c)?jsx?$/, "");
  const candidates = [
    `${stem}.ts`,
    `${stem}.tsx`,
    target,
    `${target}.ts`,
    `${target}.tsx`,
    path.join(target, "index.ts"),
  ];
  const found = candidates.find(
    (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
  );
  return found ? { found: true, path: found } : { found: false };
};
