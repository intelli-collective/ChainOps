import { createElement } from "react";

export default function NextStub({ href, src, alt, children, ...props }) {
  const clean = { ...props };
  delete clean.priority;
  if (src !== undefined) {
    return createElement("img", { src, alt, ...clean });
  }
  return createElement("a", { href, ...clean }, children);
}
