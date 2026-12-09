// Test-only stand-ins for next/link and next/navigation so the screens render in plain Node.
import { createElement } from "react";

export default function Link({ href, children, ...rest }) {
  return createElement("a", { href, ...rest }, children);
}
export function useRouter() {
  return { push() {}, back() {} };
}
