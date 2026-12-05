import { expect, it } from "vitest";
import { describeError } from "./describe-error.js";

it("[LOG-05] reports the root cause with its code and without database URLs", () => {
  const url = ["postgresql:/", "/user:placeholder@host/db"].join("");
  const cause = Object.assign(new Error(`cannot reach ${url} now`), { code: "ECONNREFUSED" });
  const text = describeError(new Error("Failed query", { cause }));

  expect(text).toBe("Error ECONNREFUSED: cannot reach <database-url> now");
});

it("does not print values that are not errors", () => {
  expect(describeError("postgres secret")).toBe("unknown error");
});
