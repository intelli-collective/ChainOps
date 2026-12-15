// Test-only stand-ins for next/link and next/navigation so the screens render in plain Node.
import { createElement } from "react";

export default function Link({ href, children, ...rest }) {
  return createElement("a", { href, ...rest }, children);
}
/** Every path passed to `router.push`, so a test can check where a screen navigated. */
export const pushes = [];
export function useRouter() {
  return {
    push(path) {
      pushes.push(path);
    },
    back() {},
  };
}
