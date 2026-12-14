import { createElement } from "react";

export default function NextStub({ href, src, alt, children, priority: _priority, ...props }) {
  if (src !== undefined) {
    return createElement("img", { src, alt, ...props });
  }
  return createElement("a", { href, ...props }, children);
}
