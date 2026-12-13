// Rules behind the profile menu's Sign out (C-02, #149, M5.2.F04). Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* try the next extension */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { initials, parseMe, performSignOut, SIGN_IN_PATH, SIGN_OUT_FAILED } =
  await import("./profile.ts");
const { ApiResponseError } = await import("#api/response-error");

const failed = (status, code) =>
  new ApiResponseError(
    { status, code, detail: "server detail", correlationId: "c-1" },
    new globalThis.Response(null, { status }),
  );

function deps(signOut) {
  const visited = [];
  return { visited, signOut, navigate: (path) => visited.push(path) };
}

test("[AC-#149-01] initials come from the first and last word of the name", () => {
  assert.equal(initials("Alex Morgan"), "AM");
  assert.equal(initials("  ana   maría   lópez ruiz "), "AR");
  assert.equal(initials("Prince"), "P");
  assert.equal(initials("émile zola"), "ÉZ");
  assert.equal(initials("   "), "?");
});

test("[AC-#149-02] a successful sign-out ends the session once, then opens the sign-in page", async () => {
  let calls = 0;
  const d = deps(async () => void calls++);
  const outcome = await performSignOut(d);
  assert.deepEqual(outcome, { ok: true });
  assert.equal(calls, 1);
  assert.deepEqual(d.visited, [SIGN_IN_PATH]);
  assert.equal(SIGN_IN_PATH, "/sign-in");
});

test("[AC-#149-03] a server error keeps the user where they are and shows the code's message", async () => {
  const d = deps(async () => {
    throw failed(429, "PLATFORM_RATE_LIMITED");
  });
  const outcome = await performSignOut(d);
  assert.deepEqual(outcome, { ok: false, message: "Too many requests. Try again shortly." });
  assert.deepEqual(d.visited, []);
});

test("[AC-#149-03] an unreachable API keeps the user where they are and says sign-out failed", async () => {
  const d = deps(async () => {
    throw new TypeError("fetch failed");
  });
  const outcome = await performSignOut(d);
  assert.deepEqual(outcome, { ok: false, message: SIGN_OUT_FAILED });
  assert.deepEqual(d.visited, []);
});

test("[AC-#149-03] an error body that is not Problem Details still says sign-out failed", async () => {
  // With the API stopped, the web server's /api proxy answers 500 with plain text.
  for (const body of ["Internal Server Error", "", undefined, {}, { detail: "no code" }]) {
    const d = deps(async () => {
      throw new ApiResponseError(body, new globalThis.Response(null, { status: 500 }));
    });
    assert.deepEqual(await performSignOut(d), { ok: false, message: SIGN_OUT_FAILED });
    assert.deepEqual(d.visited, []);
  }
});

test("[AC-#149-04] parseMe keeps only the name and e-mail the menu shows", () => {
  const me = {
    id: "u1",
    fullName: "Alex Morgan",
    email: "alex@example.test",
    emailVerifiedAt: null,
  };
  assert.deepEqual(parseMe(me), { fullName: "Alex Morgan", email: "alex@example.test" });
});

test("[AC-#149-04] parseMe refuses a body it cannot read", () => {
  for (const bad of [
    undefined,
    null,
    "x",
    {},
    { fullName: "A" },
    { fullName: 1, email: "a@b.c" },
  ]) {
    assert.throws(() => parseMe(bad), { name: "UnreadableResponseError" });
  }
});
