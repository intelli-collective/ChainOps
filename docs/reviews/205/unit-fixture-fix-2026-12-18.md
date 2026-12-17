# Unit fixture correction for #205

- Revision after autosquash: `1bc28a2ccd4683fed4fdf9be8abf21e27d95fcb4`.
- Base remains `d1fd61b1a7d1ad1c9325aa916cab018188b13708`.
- CI run 50016213717 aborted its M2 stand-in test worker with SIGABRT. The test host omitted the lifecycle provider newly required by RegistryReadFacade.
- Added the missing provider and export to the test host only. Production authorization is unchanged.

| Command | Result | Evidence |
| --- | --- | --- |
| `vitest run --project unit src/modules/m2-deployment/application/temp-stand-in.providers.spec.ts` | PASS | Both tests passed. |
| `pnpm test` | FAIL | Unrelated notification DOM test timed out finding its button; full workspace success is not claimed. |
| `vitest run --project unit --maxWorkers=2` in apps/api | PASS | Complete API unit suite exited 0 independently. |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/notifications/notifications-dom.spec.mjs` in apps/web | PASS | All 22 passed independently; initial failure did not reproduce. |
| `pnpm lint` | PASS | All eight tasks passed. |
| `pnpm typecheck` and normal commit hooks | PASS | All seven tasks passed; no bypass. |

Tests ran with the fixture correction before autosquash; autosquash changes commit identity only. No integration or browser acceptance rerun: this correction changes only test dependency injection. Coverage unavailable (not enabled). Prior handoff acceptance limitations and independent/M2/lead review requirements remain outstanding. New remote CI is required after publication.
