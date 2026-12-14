import { createElement } from "react";

export default function Link({ href, children, ...attributes }) {
  return createElement("a", { href, ...attributes }, children);
}
