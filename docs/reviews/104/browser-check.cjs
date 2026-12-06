// Run against the prepared development server. Set NODE_PATH for an external Playwright install.
const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

const devUrl = process.env.CHAINOPS_DEV_URL ?? "http://localhost:3000";
const prodUrl = process.env.CHAINOPS_PROD_URL;
const evidence = process.env.CHAINOPS_EVIDENCE ?? path.join(__dirname, "evidence");
const screenshotStyle = "nextjs-portal { display: none }";
const widths = [1440, 1280, 1024, 768, 360];

function contrast(a, b) {
  const luminance = (rgb) =>
    (rgb.match(/[\d.]+/g) ?? [])
      .slice(0, 3)
      .map((channel) => Number(channel) / 255)
      .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Number(((light + 0.05) / (dark + 0.05)).toFixed(2));
}

async function inspect(page) {
  return page.evaluate(() => {
    const measure = (node) => {
      const style = getComputedStyle(node);
      return {
        width: node.getBoundingClientRect().width,
        height: node.getBoundingClientRect().height,
        background: style.backgroundColor,
        color: style.color,
        border: style.borderTopColor,
        radius: style.borderTopLeftRadius,
        font: style.fontSize,
        padding: style.paddingInlineStart,
      };
    };
    const table = document.querySelector("table");
    const empty = [...document.querySelectorAll("section")].find((node) => node.querySelector(":scope > h2")?.textContent === "No projects yet");
    const badges = [...document.querySelectorAll("[data-variant]")].map((node) => {
      const style = getComputedStyle(node);
      let ancestor = node.parentElement;
      let background = style.backgroundColor;
      while (background === "rgba(0, 0, 0, 0)" && ancestor) {
        background = getComputedStyle(ancestor).backgroundColor;
        ancestor = ancestor.parentElement;
      }
      return { tone: node.dataset.tone, variant: node.dataset.variant, color: style.color, background };
    });
    return {
      viewport: innerWidth,
      pageWidth: document.documentElement.scrollWidth,
      tableWidth: table.parentElement.clientWidth,
      tableScrollWidth: table.parentElement.scrollWidth,
      fontLoaded: document.fonts.check('13px "Inter Variable"'),
      header: measure(table.querySelector("th")),
      row: measure(table.querySelector("tbody tr")),
      pagination: measure(document.querySelector('[aria-label="Next page"]')),
      copy: measure(document.querySelector('[aria-label="Copy Transaction hash"]')),
      empty: measure(empty),
      emptyTitle: measure(empty.querySelector("h2")),
      outlined: measure(document.querySelector('[data-variant="outlined"]')),
      badges,
    };
  });
}

async function verifyControls(page) {
  const table = page.getByRole("table", { name: "Pipeline runs" });
  const sort = table.getByRole("button", { name: "Run" });
  const header = table.getByRole("columnheader", { name: "Run" });
  const nav = page.getByRole("navigation", { name: "Pipeline runs pagination" });
  const previous = nav.getByRole("button", { name: "Previous page" });
  const next = nav.getByRole("button", { name: "Next page" });
  assert.equal(await header.getAttribute("aria-sort"), "ascending");
  assert.ok(await previous.isDisabled());
  await sort.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  assert.ok(await sort.evaluate((node) => node.matches(":focus-visible")));
  const focus = await sort.evaluate((node) => {
    const style = getComputedStyle(node);
    return { width: style.outlineWidth, color: style.outlineColor, background: getComputedStyle(node.closest("th")).backgroundColor };
  });
  const focusContrast = contrast(focus.color, focus.background);
  assert.equal(focus.width, "2px");
  assert.ok(focusContrast >= 3, JSON.stringify(focus));
  await page.keyboard.press("Enter");
  await table.getByRole("cell", { name: "#132" }).waitFor();
  assert.equal(await header.getAttribute("aria-sort"), "descending");

  await next.focus();
  await page.keyboard.press("Space");
  await nav.getByText("Showing 3–4 of 5 runs").waitFor();
  assert.ok(await previous.isEnabled());
  await next.click();
  await nav.getByText("Showing 5–5 of 5 runs").waitFor();
  assert.ok(await next.isDisabled());
  await previous.click();
  await nav.getByText("Showing 3–4 of 5 runs").waitFor();
  await page.getByRole("button", { name: "Empty", exact: true }).click();
  await table.getByText("No matching runs").waitFor();
  assert.ok(await previous.isDisabled() && await next.isDisabled());
  await page.getByRole("button", { name: "Loading", exact: true }).click();
  await table.getByText("Loading runs…").waitFor();
  assert.equal(await table.getAttribute("aria-busy"), "true");
  assert.ok(await previous.isDisabled() && await next.isDisabled());
  await page.getByRole("button", { name: "Results", exact: true }).click();
  assert.equal(await table.getAttribute("aria-busy"), null);
  return focusContrast;
}

async function verifyClipboard(browser) {
  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  try {
    const page = await context.newPage();
    await page.goto(`${devUrl}/dev/ui`);
    const copy = page.getByRole("button", { name: "Copy Transaction hash" });
    await copy.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("status").filter({ hasText: /^Copied$/ }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), `0x${"a3f9c2e1".repeat(8)}`);

    await page.evaluate(() => {
      let finish;
      let writes = 0;
      Object.defineProperty(navigator.clipboard, "writeText", {
        configurable: true,
        value: () => new Promise((resolve) => { writes += 1; finish = resolve; }),
      });
      window.finishExampleCopy = () => { finish(); return writes; };
    });
    await copy.click();
    await page.getByRole("status").filter({ hasText: /^Copying…$/ }).waitFor();
    assert.equal(await page.getByRole("status").filter({ hasText: /^Copied$/ }).count(), 0);
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => window.finishExampleCopy()), 1);
    await page.getByRole("status").filter({ hasText: /^Copied$/ }).waitFor();

    await page.evaluate(() => Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: async () => { throw new DOMException("Denied", "NotAllowedError"); },
    }));
    await copy.click();
    await page.getByRole("status").filter({ hasText: /^Could not copy$/ }).waitFor();
    assert.equal(await page.getByRole("status").filter({ hasText: /^Copied$/ }).count(), 0);
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
    await copy.click();
    await page.getByRole("status").filter({ hasText: /^Clipboard unavailable$/ }).waitFor();
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHAINOPS_CHROMIUM ?? "/usr/bin/chromium" });
  try {
    await mkdir(evidence, { recursive: true });
    const results = { chromium: browser.version(), playwright: require("playwright/package.json").version, layouts: [] };
    for (const width of widths) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width === 360 });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => { if (message.type() !== "error") return;
        if (message.location().url === `${devUrl}/favicon.ico` && /404/.test(message.text())) return;
        errors.push(message.text()); });
      const response = await page.goto(`${devUrl}/dev/ui`);
      assert.equal(response.status(), 200);
      assert.match(await page.locator('meta[name="robots"]').getAttribute("content"), /noindex.*nofollow/);
      await page.evaluate(() => document.fonts.ready);
      const { badges, ...actual } = await inspect(page);
      assert.ok(actual.pageWidth <= width, JSON.stringify(actual));
      assert.ok(actual.fontLoaded);
      assert.equal(actual.header.height, 56);
      assert.equal(actual.header.background, "rgb(25, 35, 33)");
      assert.equal(actual.header.font, "13px");
      assert.equal(actual.header.padding, "16px");
      assert.equal(actual.outlined.height, 26);
      assert.equal(actual.outlined.radius, "5px");
      assert.equal(actual.pagination.height, width === 360 ? 44 : 36);
      assert.equal(actual.copy.height, width === 360 ? 44 : 36);
      assert.equal(actual.empty.radius, "30px");
      assert.equal(actual.emptyTitle.font, "32px");
      actual.headerTextContrast = contrast(actual.header.color, actual.header.background);
      actual.paginationIconContrast = contrast(actual.pagination.color, actual.pagination.background);
      assert.ok(actual.headerTextContrast >= 4.5 && actual.paginationIconContrast >= 3);
      actual.minimumBadgeContrast = Math.min(...badges.map(({ color, background }) => contrast(color, background)));
      assert.ok(actual.minimumBadgeContrast >= 4.5, JSON.stringify(actual));
      if (width === 1440 || width === 360) {
        await page.locator("#display-table").screenshot({ style: screenshotStyle, path: path.join(evidence, `browser-table-${width}.png`) });
        await page.getByRole("heading", { name: "Screen states" }).locator("..").screenshot({ style: screenshotStyle, path: path.join(evidence, `browser-states-${width}.png`) });
        await page.locator('section[aria-label="Detail and formatting examples"]').screenshot({
          style: screenshotStyle, path: path.join(evidence, `browser-details-${width}.png`),
        });
      }
      if (width === 1440) {
        await page.getByRole("heading", { name: "Status badges" }).locator("..").locator("div").first().screenshot({
          style: screenshotStyle, path: path.join(evidence, "browser-badge-variants.png"),
        });
        actual.focusContrast = await verifyControls(page);
      }
      if (width === 360) {
        assert.ok(actual.tableScrollWidth > actual.tableWidth);
        const region = page.locator("#display-table").getByRole("region", { name: "Pipeline runs", exact: true });
        await region.focus();
        await page.keyboard.press("ArrowRight");
        await page.waitForFunction(() => document.activeElement.scrollLeft > 0);
        actual.keyboardTableScroll = true;
      }
      assert.deepEqual(errors, []);
      results.layouts.push(actual);
      await page.close();
    }
    await verifyClipboard(browser);
    results.interactions = "PASS — keyboard sorting, cursor boundaries, empty/busy states, focus, actual clipboard write and rejection/unavailability";
    if (prodUrl) {
      const page = await browser.newPage();
      const response = await page.goto(`${prodUrl}/dev/ui`);
      assert.equal(response.status(), 404);
      assert.doesNotMatch(await page.locator("body").innerText(), /UI foundation|No projects yet/);
      results.productionShowcase = 404;
      await page.close();
    }
    await writeFile(path.join(evidence, "browser-results.json"), `${JSON.stringify(results, null, 2)}\n`);
    console.log(results.interactions);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
