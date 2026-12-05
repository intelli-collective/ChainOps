import { expect, it } from "vitest";
import { defineContractSuite } from "./contract-suite.js";

// A toy contract: real and stand-in must both pass the same suite.
interface Counter {
  next(): number;
}

class RealCounter implements Counter {
  private value = 0;
  next(): number {
    return ++this.value;
  }
}

const standInCounter = (): Counter => {
  let value = 0;
  return { next: () => ++value };
};

const counterContract = defineContractSuite<Counter>("Counter", (counter) => {
  it("[TST-11] starts at one", () => {
    expect(counter().next()).toBe(1);
  });

  it("[TST-11] gives each test a fresh subject", () => {
    expect([counter().next(), counter().next()]).toEqual([1, 2]);
  });
});

counterContract("real", () => new RealCounter());
counterContract("stand-in", standInCounter);
