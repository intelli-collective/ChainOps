/** UX availability only; never an authorization decision. Module delivery enables its ID. */
const implemented = {
  overview: false,
  build: false,
  "build-runs": false,
  artifacts: false,
  scans: false,
  approvals: false,
  deployments: false,
  registry: false,
  monitoring: false,
  alerts: false,
  environments: false,
  variables: false,
  audit: false,
  team: false,
  settings: false,
} as const;

export function featureAvailability(
  development: boolean,
  preview: boolean,
): Readonly<Record<string, boolean>> {
  return Object.fromEntries(
    Object.entries(implemented).map(([id, enabled]) => [id, enabled || (development && preview)]),
  );
}
