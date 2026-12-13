// Test-only stand-in for next/link so the screens render in plain Node.
import { createElement } from "react";

export default function Link({ href, children, ...rest }) {
  return createElement("a", { href, ...rest }, children);
}

export function useRouter() {
  return { push() {}, replace() {}, back() {} };
}
