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
      heading: "Build.",
      art: undefined,
    },
    {
      Component: WorkflowPageView,
      active: "Workflow",
      heading: "From commit to contract.",
      art: "/public-pages/workflow-art.webp",
      width: 1448,
      height: 1086,
    },
    {
      Component: SecurityPageView,
      active: "Security",
      heading: "Security built into every release.",
      art: "/public-pages/security-art.webp",
      width: 1448,
      height: 1086,
    },
    {
      Component: DocsPageView,
      active: "Docs",
      heading: "Understand every part of ChainOps.",
      art: "/public-pages/docs-art.webp",
      width: 1448,
      height: 1086,
    },
  ];

  for (const { Component, active, heading, art, width, height } of cases) {
    const html = render(Component);
    assert.match(html, /href="#main-content"/);
    assert.match(html, /<main id="main-content"/);
    assert.match(html, /aria-label="ChainOps home"/);
    assert.match(html, /src="\/landing\/mark\.webp"/);
    assert.match(html, /<footer/);
    if (art) {
      assert.match(
        html,
        new RegExp(
          `src="${art.replaceAll("/", "\\/")}"[^>]*width="${width}"[^>]*height="${height}"`,
        ),
      );
    }
    assert.match(html, /href="\/sign-in"[^>]*>Sign in<\/a>/);
    assert.match(html, /href="\/sign-up"[^>]*>Get Started/);
    assert.match(html, new RegExp(`aria-current="page"[^>]*>${active}<\\/a>`));
    assert.match(html, new RegExp(heading.replace(".", "\\.")));
  }
});

test("[AC-98] home page shows the pipeline verbs, six workflow steps, six capabilities and the closing call to action", () => {
  const html = render(HomePageView);
  for (const verb of ["Build.", "Validate.", "Deploy.", "Monitor."])
    assert.match(html, new RegExp(verb));
  for (const step of ["Develop", "Validate", "Govern", "Deploy", "Monitor", "Operate"]) {
    assert.match(html, new RegExp(`<h3>${step}</h3>`));
  }
  assert.equal(
    (html.match(/<details/g) ?? []).length,
    7,
    "six capability disclosures and the mobile menu",
  );
  assert.equal((html.match(/<details[^>]*open/g) ?? []).length, 1, "only the first is open");
  for (const label of [
    "Open source friendly",
    "EVM compatible networks",
    "Governed deployments",
    "End-to-end traceability",
  ]) {
    assert.match(html, new RegExp(label));
  }
  assert.match(html, /\/landing\/hero-loop\.webm/);
  assert.match(html, /href="\/workflow"[^>]*>See the workflow/);
  assert.match(html, /Ship your next release with a record behind it\./);
});

test("[AC-98] the hero loop is decorative and the footer links to the other public pages", () => {
  const html = render(HomePageView);
  assert.match(html, /<video[^>]*aria-hidden="true"/);
  assert.match(html, /<footer[\s\S]*href="\/docs"[\s\S]*<\/footer>/);
});
