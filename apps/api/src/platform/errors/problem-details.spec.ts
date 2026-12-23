import { NotFoundException, PayloadTooLargeException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import {
  ConsistencyError,
  ForbiddenError,
  NonRetryableJobError,
  UnavailableError,
  ValidationFailedError,
} from "./platform.error.js";
import { problemTitle, problemType, statusFor, toProblemResponse } from "./problem-details.js";
import { fail, ok, toProblem } from "./result.js";

const CID = "0193a2b4-0000-7000-8000-000000000001";

describe("problem details mapping", () => {
  it("[AC-T-P-011-01] maps a failed Result to problem+json with its catalogue code and status", () => {
    const result = fail("conflict", "M4_ALREADY_DECIDED", "This run already has a decision.");
    if (result.ok) throw new Error("expected a failure");

    const problem = toProblemResponse(toProblem(result.error), "/api/v1/x", CID);

    expect(problem).toEqual({
      status: 409,
      unexpected: false,
      body: {
        type: "urn:chainops:problem:m4-already-decided",
        title: "Already decided",
        status: 409,
        detail: "This run already has a decision.",
        instance: "/api/v1/x",
        code: "M4_ALREADY_DECIDED",
        correlationId: CID,
      },
    });
  });

  it("[AC-T-P-011-01] keeps denialReasons and uses the catalogue status before the category", () => {
    const failure = {
      category: "denied" as const,
      code: "PLATFORM_NOT_AUTHENTICATED" as const,
      message: "Sign in.",
      reasons: [{ code: "ROLE_INSUFFICIENT", message: "No." }],
    };
    const { status, body } = toProblemResponse(toProblem(failure), "/p", CID);
    expect(status).toBe(401);
    expect(body.denialReasons).toEqual(failure.reasons);
  });

  it("[AC-T-P-011-01] falls back to the category status when the catalogue row has none", () => {
    expect(statusFor("M4_RUN_NOT_APPROVED", "ineligible")).toBe(409);
    expect(statusFor("M1_SANDBOX_ARGS_REJECTED", "invalidInput")).toBe(400);
    expect(statusFor("M1_SIGNER_UNAVAILABLE")).toBe(500);
  });

  it("[AC-T-P-011-01] names type and title from the code", () => {
    expect(problemType("M4_RUN_NOT_APPROVED")).toBe("urn:chainops:problem:m4-run-not-approved");
    expect(problemTitle("PLATFORM_VALIDATION_FAILED")).toBe("Validation failed");
  });

  it("[AC-T-P-011-02] answers ValidationFailedError with 400 and the field errors", () => {
    const errors = [
      { path: "reason", code: "PLATFORM_VALIDATION_FAILED" as const, message: "Required" },
    ];
    const { status, body } = toProblemResponse(new ValidationFailedError(errors), "/p", CID);
    expect(status).toBe(400);
    expect(body).toMatchObject({ code: "PLATFORM_VALIDATION_FAILED", errors });
  });

  it("answers UnavailableError with 503, Retry-After and no cause in the body (API-14)", () => {
    const error = new UnavailableError("rpc", {
      code: "M1_RPC_ERROR",
      cause: new Error("connect ECONNREFUSED https://<RPC_URL>"),
    });
    const problem = toProblemResponse(error, "/p", CID);
    expect(problem.status).toBe(503);
    expect(problem.retryAfterSeconds).toBe(10);
    expect(JSON.stringify(problem.body)).not.toMatch(/ECONNREFUSED|RPC_URL|rpc unavailable/);
  });

  it("[#523] answers ConsistencyError with 500 and no Retry-After, unlike UnavailableError", () => {
    const error = new ConsistencyError("more than one stage evidence row for this run");
    const problem = toProblemResponse(error, "/p", CID);
    expect(problem.status).toBe(500);
    expect(problem.unexpected).toBe(true);
    expect(problem.body.code).toBe("PLATFORM_INTERNAL_ERROR");
    expect(problem.retryAfterSeconds).toBeUndefined();
  });

  it("answers unknown errors with 500 PLATFORM_INTERNAL_ERROR and never their message", () => {
    const problem = toProblemResponse(new Error("select * from secrets"), "/p", CID);
    expect(problem.status).toBe(500);
    expect(problem.unexpected).toBe(true);
    expect(problem.body.code).toBe("PLATFORM_INTERNAL_ERROR");
    expect(JSON.stringify(problem.body)).not.toContain("select");
  });

  it("maps Nest's HTTP exceptions onto catalogue codes", () => {
    expect(toProblemResponse(new NotFoundException(), "/p", CID).body.code).toBe(
      "PLATFORM_NOT_FOUND",
    );
    expect(toProblemResponse(new PayloadTooLargeException(), "/p", CID).status).toBe(413);
  });

  it("maps a thrown PlatformError with a 4xx code without leaking its message", () => {
    const { status, body } = toProblemResponse(
      new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid job payload: internals"),
      "/p",
      CID,
    );
    expect(status).toBe(400);
    expect(body.detail).toBe("Some fields need attention.");
  });

  it("answers ForbiddenError with 403 M5_FORBIDDEN and keeps its reason on the error", () => {
    const error = new ForbiddenError("ROLE_INSUFFICIENT");
    expect(error.reason).toBe("ROLE_INSUFFICIENT");
    const { status, body } = toProblemResponse(error, "/p", CID);
    expect(status).toBe(403);
    expect(body.code).toBe("M5_FORBIDDEN");
  });

  it("builds ok results", () => {
    expect(ok(1)).toEqual({ ok: true, value: 1 });
  });
});
