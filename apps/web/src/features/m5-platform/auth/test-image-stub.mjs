// Test-only stand-in for next/image: a plain <img> with the same alt, src and size.
import { createElement } from "react";

export default function Image({ src, alt, width, height, className }) {
  return createElement("img", { src, alt, width, height, className });
}
