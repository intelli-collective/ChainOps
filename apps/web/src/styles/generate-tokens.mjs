import { readFile, writeFile } from "node:fs/promises";
import { URL, fileURLToPath, pathToFileURL } from "node:url";
import process from "node:process";

function registry(source) {
  if (source.theme !== "dark") throw new Error("Only the approved dark theme is defined");
  const ids = new Map();
  const names = new Set();
  for (const entry of source.tokens) {
    if (!entry.id || !entry.name || !entry.collectionId || !entry.modeId || !entry.classification)
      throw new Error("Missing token provenance");
    if (!/^--co-[a-z0-9-]+$/.test(entry.css)) throw new Error("Invalid CSS name");
    if (names.has(entry.css)) throw new Error(`Duplicate CSS name: ${entry.css}`);
    if (ids.has(entry.id)) throw new Error(`Duplicate source ID: ${entry.id}`);
    names.add(entry.css);
    ids.set(entry.id, entry);
  }
  return ids;
}

function resolve(ids, id, visited = new Set()) {
  if (visited.has(id)) throw new Error(`Alias cycle: ${id}`);
  const entry = ids.get(id);
  if (!entry) throw new Error(`Missing alias target: ${id}`);
  const value = entry.value;
  if (value?.type === "VARIABLE_ALIAS") {
    const target = ids.get(value.id);
    if (!target) throw new Error(`Missing alias target: ${value.id}`);
    if (target.type !== entry.type)
      throw new Error(`Incompatible alias types: ${id} -> ${value.id}`);
    return resolve(ids, value.id, new Set([...visited, id]));
  }
  if (entry.type === "FLOAT") {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
      throw new Error(`Invalid dimension: ${id}`);
  } else if (entry.type === "COLOR") {
    if (
      !value ||
      !["r", "g", "b", "a"].every(
        (key) => Number.isFinite(value[key]) && value[key] >= 0 && value[key] <= 1,
      )
    )
      throw new Error(`Invalid colour: ${id}`);
  } else throw new Error(`Unsupported token type: ${entry.type}`);
  return value;
}

export function resolveToken(source, id) {
  return resolve(registry(source), id);
}

function colour(value) {
  const channels = [value.r, value.g, value.b, value.a];
  // Figma's float32 channels are near byte values. Retain raw channels in the snapshot.
  if (channels.every((v) => Math.abs(v * 255 - Math.round(v * 255)) < 0.001)) {
    const hex = channels.map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, "0"),
    );
    return `#${hex.slice(0, value.a === 1 ? 3 : 4).join("")}`;
  }
  return `rgb(${[value.r, value.g, value.b].map((v) => Number((v * 255).toFixed(6))).join(" ")} / ${value.a})`;
}

export function generateTokens(source) {
  const ids = registry(source);
  const declarations = new Map();
  const put = (name, value) => {
    if (declarations.has(name)) throw new Error(`Duplicate CSS declaration: ${name}`);
    declarations.set(name, value);
  };
  for (const entry of source.tokens) {
    const value = resolve(ids, entry.id);
    put(
      entry.css,
      entry.value?.type === "VARIABLE_ALIAS"
        ? `var(${ids.get(entry.value.id).css})`
        : entry.type === "FLOAT"
          ? `${value}px`
          : colour(value),
    );
  }
  put("--co-font-family", '"Inter Variable", sans-serif');
  for (const style of source.typography) {
    if (!style.id || style.fontName.family !== "Inter")
      throw new Error("Missing typography provenance");
    const name = `--co-type-${style.role}`;
    put(`${name}-size`, `${style.fontSize}px`);
    put(`${name}-weight`, String(style.fontName.variationSettings.wght));
    put(
      `${name}-line-height`,
      style.lineHeight.unit === "PERCENT"
        ? String(style.lineHeight.value / 100)
        : `${style.lineHeight.value}px`,
    );
    put(`${name}-tracking`, `${style.letterSpacing.value / 100}em`);
  }
  for (const entry of source.geometry) {
    if (
      !entry.sourceNodeId ||
      !entry.sourceProperty ||
      !Number.isFinite(entry.value) ||
      entry.value < 0
    )
      throw new Error("Missing geometry provenance or invalid dimension");
    put(entry.css, `${entry.value}px`);
  }
  if (!source.effects.length || source.effects.some((style) => !style.id || style.effects.length))
    throw new Error("No-shadow evidence changed; review effect styles");
  put("--co-shadow", "none");
  const lines = [...declarations]
    .sort(([a], [b]) => a.localeCompare(b, "en"))
    .map(([name, value]) => `  ${name}: ${value};`);
  return `/* Generated from figma-tokens.json. Run pnpm --filter @chainops/web tokens:generate. */\n:root {\n${lines.join("\n")}\n}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const source = JSON.parse(
      await readFile(new URL("./figma-tokens.json", import.meta.url), "utf8"),
    );
    const outputIndex = process.argv.indexOf("--output");
    const output =
      outputIndex === -1
        ? fileURLToPath(new URL("./tokens.css", import.meta.url))
        : process.argv[outputIndex + 1];
    const expected = generateTokens(source);
    if (process.argv.includes("--check")) {
      const actual = await readFile(output, "utf8").catch((error) => {
        if (error.code === "ENOENT") return null;
        throw error;
      });
      if (actual !== expected)
        throw new Error("Token CSS drift: run pnpm --filter @chainops/web tokens:generate");
    } else await writeFile(output, expected);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
