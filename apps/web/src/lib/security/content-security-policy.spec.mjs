import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contentSecurityPolicy } from "./content-security-policy.ts";

const directives = (development) =>
  Object.fromEntries(
    contentSecurityPolicy("abc", development)
      .split("; ")
      .map((part) => [part.split(" ")[0], part.slice(part.indexOf(" ") + 1)]),
  );

describe("content security policy", () => {
  it("[AC-524-05] allows only nonce scripts in production", () => {
    const policy = directives(false);
    assert.equal(policy["script-src"], "'self' 'nonce-abc' 'strict-dynamic'");
    assert.equal(policy["style-src"], "'self' 'nonce-abc'");
    assert.equal(policy["object-src"], "'none'");
    assert.equal(policy["frame-ancestors"], "'none'");
    assert.equal(policy["form-action"], "'self' https://github.com");
  });

  it("[AC-524-05] allows eval in development only", () => {
    assert.match(directives(true)["script-src"], /'unsafe-eval'/);
    assert.doesNotMatch(contentSecurityPolicy("abc", false), /unsafe-eval/);
  });
});
