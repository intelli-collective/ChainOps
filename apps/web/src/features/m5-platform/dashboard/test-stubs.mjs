// Test-only stand-ins for next/link and next/navigation so the screen renders in plain Node.
import { createElement } from "react";

export default function Link({ href, children, ...rest }) {
  return createElement("a", { href, ...rest }, children);
}

// The orgs index, which the screen imports for the project name, also exports a form.
export const useRouter = () => ({ push() {} });
