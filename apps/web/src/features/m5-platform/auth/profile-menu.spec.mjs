// Click-level tests for the profile menu (C-02, #149, Figma 6290:44560) in jsdom. Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
const imageStub = new URL("./test-image-stub.mjs", import.meta.url).href;
const apiStub = new URL("./test-api-stub.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/image") return { url: imageStub, shortCircuit: true };
    if (specifier === "next/link" || specifier === "next/navigation") {
      return { url: stubs, shortCircuit: true };
    }
    if (specifier === "#api/client") return { url: apiStub, shortCircuit: true };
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

const { ProfileMenuView } = await import("#shell/profile-menu");
const { ApiResponseError } = await import("#api/response-error");

const { window, document } = globalThis;

afterEach(cleanup);

const USER = { fullName: "Alex Morgan", email: "alex@example.test" };

function mount(overrides = {}) {
  const visited = [];
  let signOutCalls = 0;
  let reloads = 0;
  const props = {
    user: USER,
    signOut: async () => void signOutCalls++,
    navigate: (path) => visited.push(path),
    reload: () => void reloads++,
    ...overrides,
  };
  render(createElement(ProfileMenuView, props));
  return { visited, calls: () => signOutCalls, reloads: () => reloads, user: userEvent.setup() };
}

test("[AC-#149-04] the trigger shows the avatar initials and name, and the menu starts closed", () => {
  mount();
  const trigger = screen.getByRole("button", { name: /Alex Morgan/ });
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(trigger.getAttribute("aria-haspopup"), "menu");
  assert.ok(trigger.textContent.includes("AM"));
  assert.equal(screen.queryByRole("menuitem", { name: "Sign out" }), null);
});

test("[AC-#149-05] opening the menu shows the name, the e-mail and Sign out", async () => {
  const { user } = mount();
  await user.click(screen.getByRole("button", { name: /Alex Morgan/ }));
  assert.ok(screen.getByRole("menu"));
  assert.ok(screen.getByText("alex@example.test"));
  assert.ok(screen.getByRole("menuitem", { name: "Sign out" }));
});

test("[AC-#149-06] Escape closes the menu and returns focus to the trigger", async () => {
  const { user } = mount();
  const trigger = screen.getByRole("button", { name: /Alex Morgan/ });
  await user.click(trigger);
  await user.keyboard("{Escape}");
  assert.equal(screen.queryByRole("menu"), null);
  assert.equal(document.activeElement, trigger);
});

test("[AC-#149-02] Sign out ends the session once and opens the sign-in page", async () => {
  const { user, visited, calls } = mount();
  await user.click(screen.getByRole("button", { name: /Alex Morgan/ }));
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  await waitFor(() => assert.deepEqual(visited, ["/sign-in"]));
  assert.equal(calls(), 1);
});

test("[AC-#149-07] a second click while signing out does nothing", async () => {
  let release;
  let started = 0;
  const gate = new Promise((resolve) => (release = resolve));
  const { user, visited } = mount({
    signOut: async () => {
      started++;
      await gate;
    },
  });
  await user.click(screen.getByRole("button", { name: /Alex Morgan/ }));
  const item = screen.getByRole("menuitem", { name: "Sign out" });
  await user.click(item);
  await user.click(item);
  assert.equal(started, 1);
  release();
  await waitFor(() => assert.deepEqual(visited, ["/sign-in"]));
  assert.equal(started, 1);
});

test("[AC-#149-03] when sign-out fails an error is shown and the user stays signed in", async () => {
  const { user, visited } = mount({
    signOut: async () => {
      throw new ApiResponseError(
        { status: 503, code: "PLATFORM_UNAVAILABLE", detail: "x", correlationId: "c-1" },
        new globalThis.Response(null, { status: 503 }),
      );
    },
  });
  await user.click(screen.getByRole("button", { name: /Alex Morgan/ }));
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  const alert = await screen.findByRole("alert");
  assert.ok(alert.textContent.includes("temporarily unavailable"));
  assert.deepEqual(visited, []);
  // The menu stays open so Sign out can be tried again.
  assert.ok(screen.getByRole("menuitem", { name: "Sign out" }));
});

test("[AC-#149-04] before the profile loads the trigger still works as a plain Account menu", async () => {
  const { user } = mount({ user: null });
  await user.click(screen.getByRole("button", { name: /Account/ }));
  assert.ok(screen.getByRole("menuitem", { name: "Sign out" }));
});

test("[AC-#149-08] Back to a page restored from the back/forward cache reloads it", () => {
  const { reloads } = mount();
  window.dispatchEvent(new window.PageTransitionEvent("pageshow", { persisted: false }));
  assert.equal(reloads(), 0);
  window.dispatchEvent(new window.PageTransitionEvent("pageshow", { persisted: true }));
  assert.equal(reloads(), 1);
});

test("[AC-#149-09] the menu holds only menu items; the identity and the error sit outside it", async () => {
  const { user } = mount({
    signOut: async () => {
      throw new TypeError("fetch failed");
    },
  });
  await user.click(screen.getByRole("button", { name: /Alex Morgan/ }));
  const menu = screen.getByRole("menu");
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  const alert = await screen.findByRole("alert");
  assert.ok(menu.children.length > 0);
  for (const child of menu.children) assert.equal(child.getAttribute("role"), "menuitem");
  assert.equal(menu.contains(alert), false);
  assert.equal(menu.contains(screen.getByText("alex@example.test")), false);
});

test("[AC-#149-10] tabbing out of the menu closes it, tabbing within it does not", async () => {
  const { user } = mount();
  // After the menu in document order, so Tab reaches it.
  const outside = document.createElement("button");
  outside.textContent = "outside";
  document.body.append(outside);
  try {
    await user.click(screen.getByRole("button", { name: /Alex Morgan/ }));
    await user.tab(); // Sign out -> the trigger, still inside the menu's container
    assert.ok(screen.getByRole("menu"));
    await user.tab(); // the trigger -> the button outside
    assert.equal(document.activeElement, outside);
    assert.equal(screen.queryByRole("menu"), null);
  } finally {
    outside.remove();
  }
});

test("[AC-#149-11] Escape is taken over only while the menu is open (a drawer must stay open)", async () => {
  const { user } = mount();
  // Closed: the key is left to the page, e.g. the mobile drawer.
  assert.equal(fireEvent.keyDown(document, { key: "Escape" }), true);
  await user.click(screen.getByRole("button", { name: /Alex Morgan/ }));
  // Open: the menu closes and the browser's own Escape handling (closing a <dialog>) is cancelled.
  assert.equal(fireEvent.keyDown(document, { key: "Escape" }), false);
  assert.equal(screen.queryByRole("menu"), null);
});
