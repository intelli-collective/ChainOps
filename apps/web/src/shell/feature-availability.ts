/** UX availability only; never an authorization decision. Placeholder routes stay unavailable. */
export function featureAvailability(development: boolean, preview: boolean) {
  return { preview: development && preview };
}
