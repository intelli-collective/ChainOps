import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/link" || specifier === "next/image") {
      return { url: stubs, shortCircuit: true };
    }
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* try next extension */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { DocsPageView, HomePageView, SecurityPageView, WorkflowPageView } =
  await import("#m5/public");

const render = (Component) => renderToStaticMarkup(createElement(Component));

test("[AC-98] all four public pages render signed out with skip link, main landmark, nav tabs, and auth links", () => {
  const cases = [
    {
      Component: HomePageView,
      active: "Product",
      heading: "Build. Validate.",
      art: "/public-pages/home-hero.webp",
      width: 618,
      height: 527,
      divided: false,
    },
    {
      Component: WorkflowPageView,
      active: "Workflow",
      heading: "From commit to contract.",
      art: "/public-pages/workflow-art.webp",
      width: 1448,
      height: 1086,
      divided: true,
    },
    {
      Component: SecurityPageView,
      active: "Security",
      heading: "Security built into every release.",
      art: "/public-pages/security-art.webp",
      width: 1448,
      height: 1086,
      divided: true,
    },
    {
      Component: DocsPageView,
      active: "Docs",
      heading: "Understand every part of ChainOps.",
      art: "/public-pages/docs-art.webp",
      width: 1448,
      height: 1086,
      divided: true,
    },
  ];

  for (const { Component, active, heading, art, width, height, divided } of cases) {
    const html = render(Component);
    assert.match(html, /href="#main-content"/);
    assert.match(html, /<main id="main-content"/);
    assert.match(html, /src="\/chainops-brand\.png"[^>]*width="165"[^>]*height="51"/);
    assert.doesNotMatch(html, /<span>ChainOps<\/span>/);
    assert.match(
      html,
      new RegExp(`src="${art.replaceAll("/", "\\/")}"[^>]*width="${width}"[^>]*height="${height}"`),
    );
    if (divided) {
      assert.match(html, /headerBarDivided/);
    } else {
      assert.doesNotMatch(html, /headerBarDivided/);
    }
    assert.match(html, /href="\/sign-in"[^>]*>Sign in<\/a>/);
    assert.match(html, /href="\/sign-up"[^>]*>Get Started/);
    assert.match(html, new RegExp(`aria-current="page"[^>]*>${active}<\\/a>`));
    assert.match(html, new RegExp(heading.replace(".", "\\.")));
  }
});

test("[AC-98] home page matches 1440x900 Figma frame with 4 feature highlights and no footer", () => {
  const html = render(HomePageView);
  for (const label of [
    "Open Source Friendly",
    "EVM Compatible Networks",
    "Governed Deployments",
    "End-to-End Traceability",
  ]) {
    assert.match(html, new RegExp(label));
  }
  assert.doesNotMatch(html, /<footer/);
});
