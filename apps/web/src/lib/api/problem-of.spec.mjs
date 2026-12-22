import assert from "node:assert/strict";
import test from "node:test";
import { problemOf } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";

test("[AC-525-01] problemOf returns the problem of an API failure", () => {
  const problem = { status: 404, code: "PLATFORM_NOT_FOUND", detail: "x", correlationId: "c" };
  assert.equal(
    problemOf(new ApiResponseError(problem, new globalThis.Response(null, { status: 404 }))),
    problem,
  );
});

test("[AC-525-01] problemOf is undefined for any other failure", () => {
  assert.equal(problemOf(new Error("boom")), undefined);
  assert.equal(problemOf(undefined), undefined);
});
