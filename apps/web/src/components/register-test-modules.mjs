import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import ts from "typescript";

const webSource = new URL("../", import.meta.url).href;

// Node handles .ts directly. Adapt only this app's JSX and CSS Module imports for static renders.
registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith(webSource) && url.endsWith(".tsx")) {
      const { outputText } = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext },
      });
      return { format: "module", shortCircuit: true, source: outputText };
    }
    if (url.startsWith(webSource) && url.endsWith(".module.css")) {
      return {
        format: "module",
        shortCircuit: true,
        source: "export default new Proxy({}, { get: (_, key) => key });",
      };
    }
    return nextLoad(url, context);
  },
});
