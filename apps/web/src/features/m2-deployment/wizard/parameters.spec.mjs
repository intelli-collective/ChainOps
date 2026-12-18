import { test } from "node:test";
import assert from "node:assert/strict";
import {
  costView,
  networkSymbol,
  parseArgument,
  parseArguments,
  parseConstructorInfo,
  parsePreflightAnswer,
  parseValueText,
  reasonText,
  serverFieldErrors,
  valueLabel,
} from "./parameters.ts";

const ADDRESS = "0x7B21A4dE93C05f18b6A2D1c47e3F90aB6c1D9E04";

test("[AC-#212-01] an address must be 0x plus 40 hex characters", () => {
  assert.deepEqual(parseArgument("address", ADDRESS), { ok: true, value: ADDRESS });
  const short = parseArgument("address", "0x123");
  assert.equal(short.ok, false);
  assert.match(short.message, /42-character Ethereum address/);
});

test("[AC-#212-01] empty values are refused, but an empty-looking string input is still required", () => {
  assert.deepEqual(parseArgument("uint256", "  "), { ok: false, message: "Required." });
  assert.deepEqual(parseArgument("string", ""), { ok: false, message: "Required." });
  assert.deepEqual(parseArgument("string", " a "), { ok: true, value: " a " });
});

test("[AC-#212-01] integers are checked against the width of the type and sent as decimal strings", () => {
  assert.deepEqual(parseArgument("uint8", "255"), { ok: true, value: "255" });
  assert.equal(parseArgument("uint8", "256").ok, false);
  assert.equal(parseArgument("uint256", "-1").ok, false);
  assert.deepEqual(parseArgument("int8", "-128"), { ok: true, value: "-128" });
  assert.equal(parseArgument("uint256", "1.5").ok, false);
  assert.deepEqual(parseArgument("uint256", String(2n ** 255n)), {
    ok: true,
    value: String(2n ** 255n),
  });
});

test("[AC-#212-01] bool, bytes and JSON types", () => {
  assert.deepEqual(parseArgument("bool", "true"), { ok: true, value: true });
  assert.equal(parseArgument("bool", "yes").ok, false);
  assert.deepEqual(parseArgument("bytes", "0xabcd"), { ok: true, value: "0xabcd" });
  assert.equal(parseArgument("bytes", "0xabc").ok, false);
  assert.equal(parseArgument("bytes4", "0xabcd").ok, false);
  assert.deepEqual(parseArgument("bytes2", "0xabcd"), { ok: true, value: "0xabcd" });
  assert.deepEqual(parseArgument("uint256[]", "[1,2]"), { ok: true, value: [1, 2] });
  assert.equal(parseArgument("address[]", "not json").ok, false);
  assert.equal(parseArgument("uint256[]", "5").ok, false);
  assert.equal(parseArgument("mapping", "x").ok, false);
});

test("[AC-#212-01] parseArguments keys errors by position and reports validity", () => {
  const inputs = [
    { name: "owner", type: "address" },
    { name: "cap", type: "uint256" },
  ];
  const good = parseArguments(inputs, [ADDRESS, "1000"]);
  assert.equal(good.valid, true);
  assert.deepEqual(good.values, [ADDRESS, "1000"]);
  const badSecond = parseArguments(inputs, [ADDRESS, "x"]);
  assert.equal(badSecond.valid, false);
  assert.deepEqual(Object.keys(badSecond.errors), ["1"]);
  assert.equal(parseArguments([], []).valid, true);
});

test("[AC-#212-04] a server message naming Argument N becomes a field error on that input", () => {
  const errors = serverFieldErrors([
    {
      code: "CONSTRUCTOR_ARGS_INVALID",
      message: "Argument 2 (cap, uint256): the value does not match the type.",
    },
    { code: "INSUFFICIENT_BALANCE", message: "ignored" },
    { code: "CONSTRUCTOR_ARGS_INVALID", message: "Expected 2 constructor argument(s), got 1." },
  ]);
  assert.deepEqual(errors, { 1: "the value does not match the type." });
});

test("[AC-#212-03] a known reason code shows its own wording; unknown codes keep the server text", () => {
  assert.match(reasonText({ code: "INSUFFICIENT_BALANCE", message: "x" }), /Top up/);
  assert.match(reasonText({ code: "GAS_LIMIT_EXCEEDED", message: "x" }), /more gas than/);
  assert.equal(reasonText({ code: "SOMETHING_NEW", message: "server text" }), "server text");
});

test("[AC-#212-02] the cost cards show gas, maximum cost, balance, balance after and runway", () => {
  const view = costView(
    {
      gasLimit: "768134",
      maxFeePerGasWei: "25000000000",
      maxCostWei: "16000000000000000",
      balanceWei: "420000000000000000",
      balanceAfterWei: "404000000000000000",
    },
    "SepoliaETH",
  );
  assert.equal(view.gasLimit, "768,134");
  assert.equal(view.maxFeeGwei, "25.0");
  assert.equal(view.maxCost, "0.016 SepoliaETH");
  assert.equal(view.balance, "0.42 SepoliaETH");
  assert.equal(view.balanceAfter, "0.404 SepoliaETH");
  assert.equal(view.moreDeployments, 25);
  assert.equal(view.enoughFunds, true);
});

test("[AC-#212-02] a zero maximum cost has no runway figure", () => {
  const view = costView(
    {
      gasLimit: "0",
      maxFeePerGasWei: "0",
      maxCostWei: "0",
      balanceWei: "1",
      balanceAfterWei: "1",
    },
    "ETH",
  );
  assert.equal(view.moreDeployments, null);
});

test("[AC-#212-02] malformed server answers are rejected, not shown", () => {
  assert.equal(parsePreflightAnswer({ gasLimit: "1" }), null);
  assert.equal(parsePreflightAnswer(null), null);
  assert.equal(parseConstructorInfo({ contractName: 1 }), null);
  const info = parseConstructorInfo({
    artifactId: "a",
    contractName: "Escrow",
    payable: false,
    inputs: [{ name: "arbiter", type: "address" }],
  });
  assert.deepEqual(info.inputs, [{ name: "arbiter", type: "address" }]);
  assert.equal(networkSymbol("sepolia"), "SepoliaETH");
  assert.equal(networkSymbol("local_hardhat"), "ETH");
});

test("[AC-#246-01] parseValueText turns coin units into exact whole wei", () => {
  assert.deepEqual(parseValueText(""), { ok: true, wei: "0" });
  assert.deepEqual(parseValueText(" 1 "), { ok: true, wei: "1000000000000000000" });
  assert.deepEqual(parseValueText("0.5"), { ok: true, wei: "500000000000000000" });
  assert.deepEqual(parseValueText("0.000000000000000001"), { ok: true, wei: "1" });
  for (const bad of ["-1", "1e3", "abc", "1.", ".5", "0.0000000000000000001", "1,5"]) {
    assert.equal(parseValueText(bad).ok, false, bad);
  }
  assert.equal(parseValueText("9".repeat(70)).ok, false);
  assert.equal(valueLabel("500000000000000000", "SepoliaETH"), "0.5 SepoliaETH");
  assert.equal(valueLabel("0", "ETH"), "0 ETH");
});
