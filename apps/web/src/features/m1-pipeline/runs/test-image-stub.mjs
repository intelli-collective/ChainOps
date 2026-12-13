// Test-only Next image boundary; browser acceptance checks the actual SVG assets.
import { createElement } from "react";
export default function Image({ src, alt, width, height }) {
  return createElement("img", { src, alt, width, height });
}
