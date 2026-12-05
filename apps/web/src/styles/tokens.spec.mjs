import { URL } from "node:url";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import process from "node:process";
import { deserialize, serialize } from "node:v8";
import { generateTokens, resolveToken } from "./generate-tokens.mjs";

const source = JSON.parse(await readFile(new URL("./figma-tokens.json", import.meta.url), "utf8"));
const css = await readFile(new URL("./tokens.css", import.meta.url), "utf8");
const copy = () => deserialize(serialize(source));
const token = (name) => source.tokens.find((entry) => entry.css === name);

test("[#91] emits deterministic CSS matching the checked-in source snapshot", () => {
  assert.equal(generateTokens(source), css);
  assert.equal(generateTokens({ ...source, tokens: [...source.tokens].reverse() }), css);
});

test("[#91] preserves finalized Atlas values and semantic aliases", () => {
  assert.equal(token("--co-bg-canvas").id, "VariableID:6688:22849");
  const value = resolveToken(source, token("--co-bg-canvas").id);
  assert.equal(Math.round(value.r * 255), 11);
  assert.equal(Math.round(value.g * 255), 10);
  assert.equal(Math.round(value.b * 255), 9);
  for (const entry of source.tokens) {
    if (entry.value.type === "VARIABLE_ALIAS") {
      const target = source.tokens.find((item) => item.id === entry.value.id);
      assert.ok(css.includes(`${entry.css}: var(${target.css});`));
    }
  }
});

test("[#91] serializes every source primitive without changing its value", () => {
  const declarations = new Map(
    [...css.matchAll(/(--co-[a-z0-9-]+): ([^;]+);/g)].map((match) => [match[1], match[2]]),
  );
  for (const entry of source.tokens) {
    if (entry.value.type === "VARIABLE_ALIAS") continue;
    const emitted = declarations.get(entry.css);
    if (entry.type === "FLOAT") assert.equal(emitted, `${entry.value}px`);
    else {
      assert.match(emitted, /^#[0-9a-f]{6}([0-9a-f]{2})?$/);
      const channels = ["r", "g", "b", "a"];
      for (const [index, channel] of channels.entries()) {
        const byte = emitted.slice(1 + index * 2, 3 + index * 2);
        const actual = byte ? Number.parseInt(byte, 16) / 255 : 1;
        assert.ok(Math.abs(actual - entry.value[channel]) < 0.00001, `${entry.name}/${channel}`);
      }
    }
  }
});

test("[#91] keeps supplemental roles separate and excludes legacy Atlas roles", () => {
  assert.equal(token("--co-status-info-bg").classification, "supplemental");
  assert.equal(token("--co-status-neutral-fg").id, "VariableID:149:84");
  assert.ok(!source.tokens.some((entry) => entry.name.includes("legacy")));
  assert.ok(source.tokens.every((entry) => entry.modeId !== "6:0"));
  assert.equal(source.theme, "dark");
});

test("[#91] rejects duplicate CSS names, missing aliases and alias cycles", () => {
  const duplicate = copy();
  duplicate.tokens[1].css = duplicate.tokens[0].css;
  assert.throws(() => generateTokens(duplicate), /Duplicate CSS/);
  const missing = copy();
  missing.tokens[0].value = { type: "VARIABLE_ALIAS", id: "missing" };
  assert.throws(() => generateTokens(missing), /Missing alias/);
  const cyclic = copy();
  cyclic.tokens[0].value = { type: "VARIABLE_ALIAS", id: cyclic.tokens[0].id };
  assert.throws(() => generateTokens(cyclic), /Alias cycle/);
});

test("[#91] rejects invalid colours, dimensions and missing provenance", () => {
  const invalid = copy();
  const primitive = invalid.tokens.find((entry) => entry.type === "COLOR" && "r" in entry.value);
  primitive.value.r = 2;
  assert.throws(() => generateTokens(invalid), /Invalid colour/);
  const dimension = copy();
  dimension.tokens.find((entry) => entry.type === "FLOAT").value = -1;
  assert.throws(() => generateTokens(dimension), /Invalid dimension/);
  const provenance = copy();
  delete provenance.tokens[0].collectionId;
  assert.throws(() => generateTokens(provenance), /provenance/);
});

function luminance({ r, g, b }) {
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}
function contrast(foreground, background) {
  const a = foreground.a ?? 1;
  const composite = Object.fromEntries(
    ["r", "g", "b"].map((channel) => [
      channel,
      foreground[channel] * a + background[channel] * (1 - a),
    ]),
  );
  const values = [luminance(composite), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("[#91] source status and action text pairs meet WCAG AA normal-text contrast", () => {
  for (const role of [
    "status-success",
    "status-warning",
    "status-error",
    "status-info",
    "status-neutral",
    "action-primary",
    "action-secondary",
    "action-caution",
  ]) {
    const fg = resolveToken(source, token(`--co-${role}-fg`).id);
    const bg = resolveToken(source, token(`--co-${role}-bg`).id);
    assert.ok(contrast(fg, bg) >= 4.5, `${role} has contrast ${contrast(fg, bg)}`);
  }
});

test("[#91] primary, secondary and muted text meet AA on finalized content surfaces", () => {
  for (const role of ["primary", "secondary", "muted"]) {
    for (const surface of ["canvas", "shell", "section", "card", "nested"]) {
      const fg = resolveToken(source, token(`--co-text-${role}`).id);
      const bg = resolveToken(source, token(`--co-bg-${surface}`).id);
      assert.ok(contrast(fg, bg) >= 4.5, `${role} on ${surface}`);
    }
  }
});

test("[#91] focus colour meets non-text contrast against adjacent content surfaces", () => {
  const fg = resolveToken(source, token("--co-border-focus").id);
  for (const surface of ["canvas", "card", "control"]) {
    assert.ok(contrast(fg, resolveToken(source, token(`--co-bg-${surface}`).id)) >= 3);
  }
});

test("[#91] drift check detects edited output without overwriting it", async () => {
  const directory = await mkdtemp(join(tmpdir(), "chainops-tokens-"));
  try {
    const output = join(directory, "tokens.css");
    await writeFile(output, "/* deliberately stale fixture */\n");
    const result = spawnSync(
      process.execPath,
      [new URL("./generate-tokens.mjs", import.meta.url).pathname, "--check", "--output", output],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Token CSS drift/);
    assert.equal(await readFile(output, "utf8"), "/* deliberately stale fixture */\n");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("[#91] rejects incompatible aliases in both directions and intermediate chains", () => {
  for (const [from, to] of [
    ["COLOR", "FLOAT"],
    ["FLOAT", "COLOR"],
  ]) {
    const invalid = copy();
    const entry = invalid.tokens.find((item) => item.type === from);
    const target = invalid.tokens.find((item) => item.type === to);
    entry.value = { type: "VARIABLE_ALIAS", id: target.id };
    assert.throws(() => generateTokens(invalid), /Incompatible alias types/);
    assert.throws(() => resolveToken(invalid, entry.id), /Incompatible alias types/);
  }
  const chain = copy();
  const alias = chain.tokens.find((item) => item.value.type === "VARIABLE_ALIAS");
  chain.tokens.find((item) => item.id === alias.value.id).type = "FLOAT";
  assert.throws(() => generateTokens(chain), /Incompatible alias types/);
});
