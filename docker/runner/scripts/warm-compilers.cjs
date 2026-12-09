// Pinned Hardhat downloaders populate the real caches; no downloader/verification patching.
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { createRequire } = require("node:module");
const { pathToFileURL } = require("node:url");

async function warm() {
  if (process.platform !== "linux" || process.arch !== "x64") {
    throw new Error("Runner #96 supports linux/amd64; arm64 awaits SP-05b");
  }
  const root = "/opt/chainops";
  const lock = JSON.parse(await fs.readFile(`${root}/compilers.lock.json`, "utf8"));
  const require2 = createRequire(`${root}/hh2/package.json`);
  const { getCompilersDir } = require2("hardhat/internal/util/global-dir");
  const { CompilerDownloader } = require2("hardhat/internal/solidity/compiler/downloader");
  const v2 = await getCompilersDir();
  for (const [platform, metadata] of Object.entries(lock.platforms)) {
    await fs.mkdir(path.join(v2, platform), { recursive: true });
    await fs.writeFile(path.join(v2, platform, "list.json"), JSON.stringify(metadata));
    const downloader = CompilerDownloader.getConcurrencySafeDownloader(platform, v2);
    for (const version of lock.versions) {
      await downloader.downloadCompiler(
        version,
        async () => {},
        async () => {},
      );
      if (!(await downloader.getCompiler(version))) throw new Error("Compiler unavailable");
    }
  }
  const v3 = path.join(path.dirname(v2), "compilers-v3");
  await fs.cp(v2, v3, { recursive: true });
  const { downloadSolcCompilers } = await import(
    pathToFileURL(
      `${root}/hh3/node_modules/hardhat/dist/src/internal/builtin-plugins/solidity/build-system/compiler/index.js`,
    ).href
  );
  await downloadSolcCompilers(new Set(lock.versions), true);
  // Re-verify every binary in both layouts against the committed upstream SHA-256 pins.
  for (const cache of [v2, v3]) {
    for (const [platform, metadata] of Object.entries(lock.platforms)) {
      for (const build of metadata.builds) {
        const data = await fs.readFile(path.join(cache, platform, build.path));
        const sha = crypto.createHash("sha256").update(data).digest("hex");
        if (`0x${sha}` !== build.sha256) throw new Error("Compiler digest mismatch");
      }
    }
  }
  console.log(`Verified ${lock.versions.length} compiler versions in native/WASM v2/v3 caches`);
}

warm().catch(() => {
  console.error("Compiler cache preparation failed");
  process.exitCode = 1;
});
