import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ValidationFailedError } from "../errors/platform.error.js";
import {
  MAX_FIELD_ERRORS,
  createSchemaValidationPipe,
  toFieldErrors,
} from "./schema-validation.pipe.js";

const schema = z.strictObject({
  reason: z.string().min(1),
  items: z.array(z.strictObject({ name: z.string() })),
});

describe("schema validation pipe", () => {
  it("[AC-T-P-011-02] throws ValidationFailedError with one field error per issue", async () => {
    const pipe = createSchemaValidationPipe();
    const failure = await pipe
      .transform({ items: [{ name: 1 }] }, { type: "body", schema })
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ValidationFailedError);
    const paths = (failure as ValidationFailedError).errors.map((e) => e.path).sort();
    expect(paths).toEqual(["items.0.name", "reason"]);
    for (const e of (failure as ValidationFailedError).errors) {
      expect(e.code).toBe("PLATFORM_VALIDATION_FAILED");
      expect(e.message.length).toBeGreaterThan(0);
    }
  });

  it("[AC-T-P-011-02] rejects unknown keys (BE-32) and returns the parsed value when valid", async () => {
    const pipe = createSchemaValidationPipe();
    await expect(
      pipe.transform({ reason: "x", items: [], extra: 1 }, { type: "body", schema }),
    ).rejects.toBeInstanceOf(ValidationFailedError);
    await expect(
      pipe.transform({ reason: "x", items: [] }, { type: "body", schema }),
    ).resolves.toEqual({
      reason: "x",
      items: [],
    });
  });

  it("caps the number of field errors", () => {
    const issues = Array.from({ length: MAX_FIELD_ERRORS + 10 }, (_, i) => ({
      message: "bad",
      path: [i],
    }));
    expect(toFieldErrors(issues)).toHaveLength(MAX_FIELD_ERRORS);
    expect(toFieldErrors([{ message: "bad" }])[0]?.path).toBe("");
  });
});
