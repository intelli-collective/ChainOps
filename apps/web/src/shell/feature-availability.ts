/** UX availability only; never an authorization decision. Module delivery enables its ID. */
const implemented = {
  overview: false,
  build: true,
  "build-runs": true,
  artifacts: true,
  scans: true,
  "security-scan-list": true,
  "security-policies": true,
  approvals: true,
  deployments: true,
  registry: true,
  monitoring: true,
  "monitoring-overview": true,
  "monitoring-watchers": true,
  "monitoring-events": true,
  "monitoring-failures": true,
  alerts: true,
  "alert-inbox": true,
  "alert-rules": true,
  environments: true,
  variables: false,
  audit: true,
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
