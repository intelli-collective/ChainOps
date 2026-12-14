import { createElement } from "react";

export default function NextStub({ href, src, alt, children, className, width, height }) {
  if (src !== undefined) {
    return createElement("img", { src, alt, className, width, height });
  }
  return createElement("a", { href, className }, children);
}
