const assert = require("node:assert/strict");
const { mkdir, mkdtemp, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

const dev = process.env.CHAINOPS_DEV_URL ?? "http://localhost:3000";
const prod = process.env.CHAINOPS_PROD_URL;
let evidence;
const widths = [1440, 1280, 1024, 900, 768, 600, 360, 320];
const screenshot = { style: "nextjs-portal { display: none }" };
const sample = (page) => page.getByRole("textbox", { name: "Sample address" });
const trigger = (page) => page.getByRole("button", { name: "Open form dialog" });
const modal = (page) => page.getByRole("dialog", { name: "Example form dialog" });
const noteList = (page) => page.getByRole("list", { name: "Feedback" });
const invalidAddress = "0x1111111111111111111111111111111111111111";
const validAddress = "0x2222222222222222222222222222222222222222";

async function focusIs(locator) {
  const focus = await locator.evaluate((element) => ({
    matches: element === document.activeElement,
    expected: element.outerHTML.slice(0, 140),
    actual: document.activeElement?.outerHTML.slice(0, 140),
  }));
  assert.ok(focus.matches, JSON.stringify(focus));
}

async function ready(page) {
  const response = await page.goto(`${dev}/dev/ui`);
  assert.equal(response.status(), 200);
  await trigger(page).waitFor();
  await page.evaluate(() => document.fonts.ready);
}

async function fit(page) {
  return page.evaluate(() => {
    const field = document.querySelector('[name="address"]');
    const panel = field.closest('[data-testid="narrow-fields"]');
    const dialog = document.querySelector("dialog[open]");
    const rect = dialog?.getBoundingClientRect();
    return {
      viewport: innerWidth,
      height: innerHeight,
      content: document.documentElement.scrollWidth,
      panel: panel.clientWidth,
      field: field.getBoundingClientRect().width,
      dialog: rect && { x: rect.x, y: rect.y, width: rect.width, height: rect.height, scroll: dialog.scrollHeight },
    };
  });
}

async function responsive(page) {
  const results = [];
  const field = sample(page);
  await field.fill("Persistent sample text after resizing");
  await field.focus();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await focusIs(field);
    assert.equal(await field.inputValue(), "Persistent sample text after resizing");
    const result = await fit(page);
    assert.ok(result.content <= width + 1, JSON.stringify(result));
    assert.ok(result.field <= result.panel && result.panel <= 232, JSON.stringify(result));
    results.push(result);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const width of [148, 188, 232]) {
    await page.getByTestId("narrow-fields").evaluate((panel, size) => { panel.style.inlineSize = size + "px"; }, width);
    const result = await fit(page);
    assert.ok(result.field < width && result.content === 1440);
    await focusIs(field);
    results.push({ parent: width, ...result });
  }
  await page.getByTestId("narrow-fields").evaluate((panel) => panel.style.removeProperty("inline-size"));
  await trigger(page).click();
  const input = modal(page).getByRole("textbox", { name: "Dialog field" });
  await input.fill("A dialog value that survives reflow");
  await input.focus();
  for (const [width, height] of [...widths.map((width) => [width, 900]), [360, 740], [740, 360], [320, 240], [360, 170]]) {
    await page.setViewportSize({ width, height });
    await focusIs(input);
    assert.equal(await input.inputValue(), "A dialog value that survives reflow");
    const { dialog } = await fit(page);
    assert.ok(dialog.width <= 560 && dialog.x >= 15 && dialog.x + dialog.width <= width - 15);
    assert.ok(dialog.y >= 15 && dialog.height <= height - 31, JSON.stringify(dialog));
    results.push({ width, height, dialog });
  }
  await modal(page).getByRole("button", { name: "Done" }).scrollIntoViewIfNeeded();
  await page.keyboard.press("Escape");
  await modal(page).waitFor({ state: "hidden" });
  await focusIs(trigger(page));
  await page.setViewportSize({ width: 640, height: 360 });
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
  assert.equal(await page.evaluate(() => visualViewport.scale), 2);
  assert.ok((await fit(page)).content <= 641);
  await session.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
  return results;
}

function ratio(a, b) {
  const luma = (color) => color.match(/[\d.]+/g).slice(0, 3)
    .map((value) => Number(value) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const [light, dark] = [luma(a), luma(b)].sort((one, two) => two - one);
  return Number(((light + 0.05) / (dark + 0.05)).toFixed(2));
}
async function contrast(page) {
  const measured = await sample(page).evaluate((input) => {
    const css = getComputedStyle(input);
    const card = getComputedStyle(input.closest('[data-testid="narrow-fields"]'));
    return { fill: css.backgroundColor, stroke: css.borderColor, surrounding: card.backgroundColor,
      text: css.color, focused: css.outlineColor, focusVisible: input.matches(":focus-visible") };
  });
  return { fill: ratio(measured.stroke, measured.fill), surrounding: ratio(measured.stroke, measured.surrounding),
    text: ratio(measured.text, measured.fill),
    ...(measured.focusVisible && { focus: ratio(measured.focused, measured.surrounding) }) };
}

async function forms(page) {
  const input = sample(page);
  const submit = page.getByRole("button", { name: "Submit synthetic form" });
  await input.focus();
  const base = await contrast(page);
  assert.ok(base.fill >= 3 && base.surrounding >= 3 && base.text >= 4.5);
  await input.fill("invalid");
  await submit.click();
  await page.getByText("expected 0x + 40 hex characters").waitFor();
  await input.fill(invalidAddress);
  await submit.click();
  await page.getByText("Server: This sample address is already registered.").waitFor();
  await page.getByText("Server: An item outside this example needs attention.").waitFor();
  assert.equal(await input.getAttribute("aria-invalid"), "true");
  await input.focus();
  const invalid = await contrast(page);
  assert.ok(invalid.fill >= 3 && invalid.surrounding >= 3 && (invalid.focus ?? 0) >= 3);
  const described = await input.getAttribute("aria-describedby");
  assert.equal(described.split(" ").length, 2);
  await page.setViewportSize({ width: 360, height: 900 });
  await page.getByTestId("narrow-fields").screenshot({ ...screenshot, path: path.join(evidence, "fields-360.png") });
  await input.fill(validAddress);
  assert.equal(await input.getAttribute("aria-invalid"), null);
  await page.getByRole("checkbox", { name: "Email channel" }).check();
  await submit.click();
  await page.getByText("Synthetic submission accepted. Channels: web, email. Include: false. Notes: empty.").waitFor();
  await input.fill(invalidAddress);
  await submit.click();
  await input.fill(validAddress);
  await submit.click();
  await page.getByText(/Synthetic submission accepted/).waitFor();
  await page.waitForTimeout(500);
  assert.equal(await page.getByText(/already registered/).count(), 0);
  return { base, invalid };
}

async function consecutiveEscape(page) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
}

async function dialogs(page) {
  const dialog = modal(page);
  const close = dialog.getByRole("button", { name: "Close dialog" });
  const done = dialog.getByRole("button", { name: "Done" });
  const outside = page.getByRole("button", { name: "Show success", includeHidden: true });
  await trigger(page).click();
  await focusIs(close);
  await page.keyboard.press("Shift+Tab");
  await focusIs(done);
  await page.keyboard.press("Tab");
  await focusIs(close);
  await page.keyboard.press("Tab");
  await focusIs(dialog.getByRole("textbox"));
  assert.equal(await outside.evaluate((node) => { node.focus(); return node === document.activeElement; }), false);
  await dialog.getByRole("button", { name: "Toggle extra control" }).click();
  await page.keyboard.press("Tab");
  await focusIs(dialog.getByRole("button", { name: "Extra control", exact: true }));
  await dialog.getByRole("button", { name: "Toggle extra control" }).click();
  await page.keyboard.press("Tab");
  await focusIs(dialog.getByRole("button", { name: "Disable dialog controls" }));
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await focusIs(trigger(page));
  await trigger(page).click();
  await dialog.getByRole("button", { name: "Disable dialog controls" }).click();
  await page.keyboard.press("Tab");
  await focusIs(dialog.getByRole("heading"));
  assert.ok(await close.isDisabled());
  await consecutiveEscape(page);
  assert.ok(await dialog.isVisible(), "consecutive Escape presses closed a locked dialog");
  await focusIs(dialog.getByRole("heading"));

  // Exercise an already-closed native node even on engines where Escape respects closedby.
  await dialog.evaluate((node) => node.close());
  await dialog.waitFor({ timeout: 3000 });
  await focusIs(dialog.getByRole("heading"));
  assert.equal(await outside.evaluate((node) => { node.focus(); return node === document.activeElement; }), false);

  await page.getByRole("button", { name: "Remove modal example", includeHidden: true }).evaluate((button) => button.click());
  await dialog.waitFor({ state: "hidden" });
  await focusIs(trigger(page));
  await trigger(page).click();
  await close.click();
  await dialog.waitFor({ state: "hidden" });
  await focusIs(trigger(page));
  await trigger(page).click();
  await dialog.evaluate((node) => node.close());
  await dialog.waitFor({ state: "hidden" });
  await focusIs(trigger(page));
  await trigger(page).click();
  await page.getByRole("button", { name: "Open form dialog", includeHidden: true }).evaluate((button) => button.remove());
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
}

async function confirmation(page) {
  const open = page.getByRole("button", { name: "Open typed confirmation" });
  const dialog = page.getByRole("dialog", { name: "Confirm the example" });
  const input = dialog.getByRole("textbox");
  const submit = dialog.getByRole("button", { name: "Confirm example" });
  await page.getByRole("checkbox", { name: "Reject confirmation" }).check();
  await open.click();
  await focusIs(input);
  await input.fill("chainops");
  await input.press("Enter");
  assert.ok(await submit.isDisabled());
  await input.fill("CHAINOPS");
  await input.press("Enter");
  await dialog.getByText("Confirmation in progress.").waitFor();
  await dialog.locator("form").evaluate((form) => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  await consecutiveEscape(page);
  assert.ok(await dialog.isVisible(), "consecutive Escape presses closed a pending rejection");
  assert.ok(await dialog.getByRole("button", { name: "Cancel" }).isDisabled());
  await dialog.evaluate((node) => node.close());
  await dialog.waitFor({ timeout: 3000 });
  await focusIs(input);
  await dialog.getByRole("alert").getByText("Confirmation failed. Try again.").waitFor();
  assert.equal(await input.inputValue(), "CHAINOPS");
  await page.getByText("Confirmation calls: 1").waitFor();
  await submit.click();
  await dialog.getByRole("alert").waitFor();
  await page.getByText("Confirmation calls: 2").waitFor();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await focusIs(open);
  await page.getByRole("checkbox", { name: "Reject confirmation" }).uncheck();
  await open.click();
  assert.equal(await input.inputValue(), "");
  await input.fill("CHAINOPS");
  await page.setViewportSize({ width: 1440, height: 900 });
  await dialog.screenshot({ ...screenshot, path: path.join(evidence, "typed-1440.png") });
  await submit.click();
  await dialog.getByText("Confirmation in progress.").waitFor();
  await consecutiveEscape(page);
  assert.ok(await dialog.isVisible(), "consecutive Escape presses closed a pending success");
  await dialog.waitFor({ state: "hidden" });
  await focusIs(open);
  await open.click();
  await input.fill("CHAINOPS");
  await submit.click();
  await page.getByRole("button", { name: "Remove modal example", includeHidden: true }).evaluate((button) => button.click());
  await open.click();
  await page.waitForTimeout(1000);
  assert.ok(await dialog.isVisible());
  assert.equal(await input.inputValue(), "");
  await page.keyboard.press("Escape");
}

async function notifications(page) {
  await page.clock.install();
  const trigger = page.getByRole("button", { name: "Show all notifications" });
  await trigger.click();
  await focusIs(trigger);
  const list = noteList(page);
  const items = list.getByRole("listitem");
  const dismiss = list.getByRole("button", { name: "Dismiss Example success" });
  await items.nth(2).waitFor();
  assert.equal(await items.count(), 3);
  const live = page.locator('[aria-live="polite"][aria-relevant="additions"]');
  assert.match(await live.innerText(), /success.*info.*warning/s);
  assert.doesNotMatch(await live.innerText(), /Example error/);
  await dismiss.hover();
  await page.clock.runFor(6500);
  assert.ok(await dismiss.isVisible());
  await dismiss.focus();
  await page.mouse.move(2, 300);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 720 });
    assert.ok((await list.boundingBox()).width <= Math.min(339, width - 16));
    await focusIs(dismiss);
  }
  await page.setViewportSize({ width: 320, height: 180 });
  await page.clock.runFor(6500);
  await focusIs(dismiss);
  assert.ok(await dismiss.isVisible());
  assert.ok((await list.boundingBox()).width <= 304);
  await list.screenshot({ ...screenshot, path: path.join(evidence, "toast-320.png") });
  const palette = {};
  async function measure(item) {
    const { severity, bg, foreground, icon } = await item.evaluate((node) => ({
      severity: node.dataset.severity,
      bg: getComputedStyle(node).backgroundColor,
      foreground: getComputedStyle(node).color,
      icon: getComputedStyle(node.firstElementChild).color,
    }));
    palette[severity] = { text: ratio(bg, foreground), icon: ratio(bg, icon) };
    assert.ok(palette[severity].text >= 4.5 && palette[severity].icon >= 3);
  }
  for (const item of await items.all()) await measure(item);
  await dismiss.press("Enter");
  const error = list.getByRole("button", { name: "Dismiss Example error" });
  const warning = list.getByRole("button", { name: "Dismiss Example warning" });
  await error.waitFor();
  await focusIs(warning);
  await measure(list.locator('[data-severity="error"]'));
  await page.clock.runFor(13000);
  assert.equal(await items.count(), 2);
  await error.press("Space");
  await focusIs(warning);
  await warning.press("Enter");
  await list.waitFor({ state: "hidden" });
  await focusIs(trigger);
  const infoTrigger = page.getByRole("button", { name: "Show info" });
  await infoTrigger.click();
  await list.waitFor();
  await page.clock.runFor(4000);
  await page.setViewportSize({ width: 600, height: 450 });
  await page.clock.runFor(2200);
  await list.waitFor({ state: "hidden" });
  await focusIs(infoTrigger);
  return palette;
}

(async () => {
  evidence = process.env.CHAINOPS_EVIDENCE ?? (await mkdtemp(path.join(tmpdir(), "chainops-105-")));
  await mkdir(evidence, { recursive: true });
  const executablePath = process.env.CHAINOPS_CHROMIUM_EXECUTABLE;
  console.log(`Browser evidence directory: ${evidence}`);
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" && !message.location().url.endsWith("/favicon.ico"))
        errors.push(message.text());
    });
    await ready(page);
    const layouts = await responsive(page);
    await ready(page);
    const contrast = await forms(page);
    await dialogs(page);
    await ready(page);
    await confirmation(page);
    await ready(page);
    const toastContrast = await notifications(page);
    assert.deepEqual(errors, []);
    let production = null;
    if (prod) {
      production = (await page.goto(`${prod}/dev/ui`)).status();
      assert.equal(production, 404);
    }
    const results = { chromium: browser.version(), playwright: require("playwright/package.json").version,
      layouts, zoom: "CDP visual viewport 2x plus reduced layout viewport",
      contrast, toastContrast, forms: "PASS", dialogs: "PASS", confirmation: "PASS", notifications: "PASS", consoleErrors: errors,
      production, reviewRegressions: { consecutiveEscape: "PASS", nativeCloseRecovery: "PASS", toastDismissalFocus: "PASS" } };
    await writeFile(path.join(evidence, "browser-results.json"), JSON.stringify(results, null, 2) + "\n");
    console.log(JSON.stringify(results));
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
