// Click-level tests for the notification bell and inbox (M5.7.F01, M5.7.F02, #146) in jsdom. The
// HTTP boundary (`#api/client`) is a recording stub; everything above it is the real screen. Run
// with `node --import ../../../components/register-test-modules.mjs --test` (see package.json).
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { URL } from "node:url";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const stubs = new URL("../orgs/test-stubs.mjs", import.meta.url).href;
const apiStub = new URL("./test-api-stub.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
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

const { NotificationBell, NotificationInboxScreen, notificationKeys } =
  await import("#m5/notifications");
const { AccountShell } = await import("#shell/account-shell");
const { calls, handlers } = await import("./test-api-stub.mjs");
const { Response, document } = globalThis;
// jsdom reports a non-visible document by default, and polling only runs in a visible tab.
Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });

const reply = (status, data) => {
  const response =
    status === 204 ? new Response(null, { status }) : Response.json(data ?? {}, { status });
  return status < 400 ? { data, response } : { error: data, response };
};
const row = (over = {}) => ({
  id: "n1",
  organizationId: "o1",
  projectId: "p1",
  type: "run.awaiting_approval",
  resourceType: "run",
  resourceId: "r1",
  title: "Approval requested",
  body: "Run #128 is waiting for your approval.",
  link: "/orgs/acme/projects/p1/approvals/128",
  createdAt: "2026-10-26T14:20:00.000Z",
  readAt: null,
  ...over,
});
const three = [
  row(),
  row({
    id: "n2",
    type: "run.failed",
    title: "Tests failed",
    link: "/orgs/acme/projects/p1/build/runs/127",
  }),
  row({
    id: "n3",
    type: "deployment.confirmed",
    title: "Deployment confirmed",
    link: "/orgs/acme/projects/p1/deployments/d1",
  }),
  row({ id: "n4", title: "Older, already read", readAt: "2026-10-25T10:00:00.000Z" }),
];
const unread = (items) => items.filter((item) => item.readAt === null).length;
const list = (items = three) => ({ items, nextCursor: null, unreadCount: unread(items) });

function mount(element) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { staleTime: Infinity, retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  render(createElement(QueryClientProvider, { client }, element));
  return client;
}

beforeEach(() => {
  calls.length = 0;
  for (const key of Object.keys(handlers)) delete handlers[key];
});
afterEach(cleanup);

test("[AC-M5.7.F01] the bell shows the unread count from the API", async () => {
  handlers["GET /api/v1/notifications"] = () => reply(200, list());
  mount(createElement(NotificationBell));
  const bell = await screen.findByRole("button", { name: "Notifications, 3 unread" });
  assert.equal(within(bell).getByTestId("notification-count").textContent, "3");
});

test("[AC-M5.7.F01] the bell has no badge when everything is read", async () => {
  handlers["GET /api/v1/notifications"] = () =>
    reply(200, list([row({ readAt: "2026-10-26T15:00:00.000Z" })]));
  mount(createElement(NotificationBell));
  const bell = await screen.findByRole("button", { name: "Notifications" });
  await waitFor(() => assert.equal(calls.length, 1));
  assert.equal(within(bell).queryByTestId("notification-count"), null);
});

test("[AC-M5.7.F01] opening a notification in the popup marks it read and the count drops", async () => {
  handlers["GET /api/v1/notifications"] = () => reply(200, list());
  handlers["POST /api/v1/notifications/{id}/read"] = () => reply(204);
  mount(createElement(NotificationBell));
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("button", { name: "Notifications, 3 unread" }));
  assert.ok(screen.getByText("3 new"));
  const link = screen.getByRole("link", { name: /Approval requested/ });
  assert.equal(link.getAttribute("href"), "/orgs/acme/projects/p1/approvals/128");
  await user.click(link);
  await screen.findByRole("button", { name: "Notifications, 2 unread" });
  const post = calls.find((call) => call.method === "POST");
  assert.equal(post.path, "/api/v1/notifications/{id}/read");
  assert.deepEqual(post.init.params.path, { id: "n1" });
  // Following the link closes the popup.
  assert.equal(screen.queryByRole("region", { name: "Notifications" }), null);
});

test("[AC-M5.7.F01] opening an already read notification sends no request", async () => {
  handlers["GET /api/v1/notifications"] = () =>
    reply(200, list([row({ readAt: "2026-10-26T15:00:00.000Z" })]));
  mount(createElement(NotificationBell));
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("button", { name: "Notifications" }));
  await user.click(screen.getByRole("link", { name: /Approval requested/ }));
  assert.equal(calls.filter((call) => call.method === "POST").length, 0);
});

test("[AC-M5.7.F01] the popup shows the newest four and links to the inbox; Escape closes it", async () => {
  const many = Array.from({ length: 6 }, (_, i) => row({ id: `n${i}`, title: `Item ${i}` }));
  handlers["GET /api/v1/notifications"] = () => reply(200, list(many));
  mount(createElement(NotificationBell));
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("button", { name: "Notifications, 6 unread" }));
  const popup = screen.getByRole("region", { name: "Notifications" });
  assert.equal(within(popup).getAllByRole("listitem").length, 4);
  assert.equal(
    within(popup)
      .getByRole("link", { name: /View all notifications/ })
      .getAttribute("href"),
    "/notifications",
  );
  await user.keyboard("{Escape}");
  assert.equal(screen.queryByRole("region", { name: "Notifications" }), null);
});

test("[AC-M5.7.F01] API down: the bell stays usable and the popup says so", async () => {
  handlers["GET /api/v1/notifications"] = () =>
    reply(503, { status: 503, code: "PLATFORM_UNAVAILABLE", detail: "down" });
  mount(createElement(NotificationBell));
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("button", { name: "Notifications" }));
  await screen.findByText(/could not be loaded/);
});

test("[AC-M5.7.F02] the inbox lists notifications with their action and read state", async () => {
  handlers["GET /api/v1/notifications"] = () => reply(200, list());
  mount(createElement(NotificationInboxScreen));
  await screen.findByRole("heading", { name: "Notification Inbox" });
  assert.equal(screen.getAllByRole("listitem").length, 4);
  assert.equal(screen.getAllByRole("img", { name: "Unread" }).length, 3);
  assert.equal(screen.getAllByRole("img", { name: "Read" }).length, 1);
  const times = document.querySelectorAll('time[datetime="2026-10-26T14:20:00.000Z"]');
  assert.equal(times.length, 4);
  for (const time of times) assert.match(time.textContent, /GMT/);
  assert.ok(screen.getByRole("link", { name: /Review run: Approval requested/ }));
  assert.ok(screen.getByRole("link", { name: /View run: Tests failed/ }));
});

test("[AC-M5.7.F02] opening an inbox row marks it read and follows its link", async () => {
  handlers["GET /api/v1/notifications"] = () => reply(200, list());
  handlers["POST /api/v1/notifications/{id}/read"] = () => reply(204);
  mount(createElement(NotificationInboxScreen));
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("link", { name: /Tests failed/ }));
  await waitFor(() => assert.equal(screen.getAllByRole("img", { name: "Unread" }).length, 2));
  assert.deepEqual(calls.find((call) => call.method === "POST").init.params.path, { id: "n2" });
});

test("[AC-M5.7.F02] a notification whose link is not app-relative is shown without a link", async () => {
  handlers["GET /api/v1/notifications"] = () =>
    reply(200, list([row({ link: "https://evil.example/phish" })]));
  mount(createElement(NotificationInboxScreen));
  await screen.findByText("Approval requested");
  assert.equal(screen.queryAllByRole("link").length, 0);
});

test("[AC-M5.7.F02] an empty inbox says so", async () => {
  handlers["GET /api/v1/notifications"] = () => reply(200, list([]));
  mount(createElement(NotificationInboxScreen));
  await screen.findByRole("heading", { name: "No notifications yet" });
});

test("[AC-M5.7.F02] API down: the inbox shows an error state with a retry", async () => {
  handlers["GET /api/v1/notifications"] = () =>
    reply(503, { status: 503, code: "PLATFORM_UNAVAILABLE", detail: "down" });
  mount(createElement(NotificationInboxScreen));
  await screen.findByRole("button", { name: "Try again" });
  handlers["GET /api/v1/notifications"] = () => reply(200, list());
  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "Approval requested" });
});

test("[AC-M5.7.F02] a malformed list is an error state, not wrong data", async () => {
  handlers["GET /api/v1/notifications"] = () => reply(200, { items: "nope", unreadCount: 1 });
  mount(createElement(NotificationInboxScreen));
  await screen.findByRole("heading", { name: "Notifications could not be loaded" });
});

test("[AC-M5.7.F02] a 404 on mark-read (not yours or gone) refreshes the list from the server", async () => {
  let gets = 0;
  handlers["GET /api/v1/notifications"] = () => {
    gets += 1;
    return reply(200, gets === 1 ? list() : list([]));
  };
  handlers["POST /api/v1/notifications/{id}/read"] = () =>
    reply(404, { status: 404, code: "PLATFORM_NOT_FOUND", detail: "Not found" });
  const client = mount(createElement(NotificationInboxScreen));
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("link", { name: /Approval requested/ }));
  await screen.findByRole("heading", { name: "No notifications yet" });
  assert.ok(client.getQueryData(notificationKeys.list));
});

test("[R146-05] a failed refresh keeps the last list on screen with a notice", async () => {
  handlers["GET /api/v1/notifications"] = () => reply(200, list());
  const client = mount(createElement(NotificationInboxScreen));
  await screen.findByRole("heading", { name: "Approval requested" });
  handlers["GET /api/v1/notifications"] = () =>
    reply(503, { status: 503, code: "PLATFORM_UNAVAILABLE", detail: "down" });
  await client.refetchQueries({ queryKey: notificationKeys.list });
  await screen.findByText(/Could not refresh notifications/);
  assert.ok(screen.getByRole("heading", { name: "Approval requested" }));
  assert.equal(screen.queryByRole("heading", { name: "Notifications could not be loaded" }), null);
  // The next good poll clears the notice.
  handlers["GET /api/v1/notifications"] = () => reply(200, list());
  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => assert.equal(screen.queryByText(/Could not refresh/), null));
});

test("[R146-07] an unread row without a safe link can still be marked read (inbox)", async () => {
  handlers["GET /api/v1/notifications"] = () =>
    reply(200, list([row({ link: "https://evil.example/phish" })]));
  handlers["POST /api/v1/notifications/{id}/read"] = () => reply(204);
  mount(createElement(NotificationInboxScreen));
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("button", { name: "Mark as read: Approval requested" }));
  await waitFor(() => assert.equal(screen.getAllByRole("img", { name: "Read" }).length, 1));
  assert.equal(screen.queryByRole("button", { name: /Mark as read/ }), null);
});

test("[R146-07] an unread row without a safe link can still be marked read (popup)", async () => {
  handlers["GET /api/v1/notifications"] = () =>
    reply(200, list([row({ link: "//evil.example/x" })]));
  handlers["POST /api/v1/notifications/{id}/read"] = () => reply(204);
  mount(createElement(NotificationBell));
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("button", { name: "Notifications, 1 unread" }));
  await user.click(screen.getByRole("button", { name: "Mark as read: Approval requested" }));
  await screen.findByRole("button", { name: "Notifications" });
  assert.equal(screen.queryByRole("link", { name: /Approval requested/ }), null);
});

test("[R146-08] a poll already in flight cannot bring the count back after a row is opened", async () => {
  let gets = 0;
  let release;
  handlers["GET /api/v1/notifications"] = () => {
    gets += 1;
    if (gets === 1) return reply(200, list());
    // The second poll started before the click and answers with the old count afterwards.
    return new Promise((resolve) => {
      release = () => resolve(reply(200, list()));
    });
  };
  handlers["POST /api/v1/notifications/{id}/read"] = () => reply(204);
  const client = mount(createElement(NotificationBell));
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("button", { name: "Notifications, 3 unread" }));
  void client.refetchQueries({ queryKey: notificationKeys.list });
  await waitFor(() => assert.equal(gets, 2));
  await user.click(screen.getByRole("link", { name: /Approval requested/ }));
  await screen.findByRole("button", { name: "Notifications, 2 unread" });
  release();
  await sleep(50);
  screen.getByRole("button", { name: "Notifications, 2 unread" });
});

test("[R146-06] the account page links back to the user's organization, not history", async () => {
  handlers["GET /api/v1/notifications"] = () => reply(200, list());
  handlers["GET /api/v1/orgs"] = () =>
    reply(200, {
      items: [{ id: "o1", name: "Acme", slug: "acme", teamSize: "just-me", role: "owner" }],
    });
  mount(createElement(AccountShell, null, createElement("p", null, "content")));
  const back = await screen.findByRole("link", { name: /Back to Acme/ });
  assert.equal(back.getAttribute("href"), "/orgs/acme");
  assert.ok(screen.getByText("content"));
});

test("[AC-172] mark all read calls POST /api/v1/notifications/read-all and empties the bell", async () => {
  let cleared = false;
  handlers["GET /api/v1/notifications"] = () =>
    reply(
      200,
      cleared
        ? {
            items: three.map((item) => ({
              ...item,
              readAt: item.readAt ?? "2026-10-26T15:00:00.000Z",
            })),
            nextCursor: null,
            unreadCount: 0,
          }
        : list(),
    );
  handlers["POST /api/v1/notifications/read-all"] = () => {
    cleared = true;
    return reply(204);
  };
  mount(
    createElement(
      "div",
      null,
      createElement(NotificationBell),
      createElement(NotificationInboxScreen),
    ),
  );
  await screen.findByRole("button", { name: "Notifications, 3 unread" });
  const markAll = await screen.findByRole("button", { name: "Mark all read" });
  assert.equal(markAll.disabled, false);

  const user = userEvent.setup({ document });
  await user.click(markAll);

  await screen.findByRole("button", { name: "Notifications" });
  assert.equal(
    calls.some((c) => c.method === "POST" && c.path === "/api/v1/notifications/read-all"),
    true,
  );
  await waitFor(() =>
    assert.equal(screen.getByRole("button", { name: "Mark all read" }).disabled, true),
  );
});

test("[AC-172] unread filter switches query to unreadOnly=true and resets cursor", async () => {
  handlers["GET /api/v1/notifications"] = (init) => {
    const query = init?.params?.query;
    if (query?.unreadOnly === "true") {
      return reply(200, { items: [], nextCursor: null, unreadCount: 0 });
    }
    return reply(200, { items: [row()], nextCursor: "c1", unreadCount: 1 });
  };
  mount(createElement(NotificationInboxScreen));
  await screen.findByText("Approval requested");

  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Page 2");

  await user.click(screen.getByRole("button", { name: "Unread" }));
  await screen.findByText("No unread notifications");
  assert.equal(
    calls.some(
      (c) =>
        c.method === "GET" &&
        c.path === "/api/v1/notifications" &&
        c.init?.params?.query?.unreadOnly === "true" &&
        c.init?.params?.query?.cursor === undefined,
    ),
    true,
  );

  await user.click(screen.getByRole("button", { name: "All notifications" }));
  await screen.findByText("Approval requested");
});

test("[AC-172] pagination navigates forward and backward using nextCursor", async () => {
  handlers["GET /api/v1/notifications"] = (init) => {
    const cursor = init?.params?.query?.cursor;
    if (cursor === "c1") {
      return reply(200, {
        items: [row({ id: "n2", title: "Page two item" })],
        nextCursor: null,
        unreadCount: 1,
      });
    }
    return reply(200, { items: [row()], nextCursor: "c1", unreadCount: 1 });
  };
  mount(createElement(NotificationInboxScreen));
  await screen.findByText("Approval requested");
  assert.equal(screen.getByRole("button", { name: "Previous page" }).disabled, true);
  assert.equal(screen.getByRole("button", { name: "Next page" }).disabled, false);

  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Page two item");
  assert.ok(screen.getByText("Page 2"));
  assert.equal(screen.getByRole("button", { name: "Next page" }).disabled, true);

  await user.click(screen.getByRole("button", { name: "Previous page" }));
  await screen.findByText("Approval requested");
  assert.ok(screen.getByText("Page 1"));
});

test("[AC-172] mark all read resets cursorStack back to page 1", async () => {
  let cleared = false;
  handlers["GET /api/v1/notifications"] = (init) => {
    const cursor = init?.params?.query?.cursor;
    if (cleared) {
      return reply(200, {
        items: [row({ readAt: "2026-10-26T15:00:00.000Z" })],
        nextCursor: null,
        unreadCount: 0,
      });
    }
    if (cursor === "c1") {
      return reply(200, {
        items: [row({ id: "n2", title: "Page two item" })],
        nextCursor: null,
        unreadCount: 2,
      });
    }
    return reply(200, { items: [row()], nextCursor: "c1", unreadCount: 2 });
  };
  handlers["POST /api/v1/notifications/read-all"] = () => {
    cleared = true;
    return reply(204);
  };
  mount(createElement(NotificationInboxScreen));
  await screen.findByText("Approval requested");

  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Page two item");
  assert.ok(screen.getByText("Page 2"));

  await user.click(screen.getByRole("button", { name: "Mark all read" }));
  await screen.findByText("Approval requested");
  assert.equal(screen.queryByText("Page 2"), null);
});
