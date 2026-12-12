// Test-only stand-in for ./browser: records where a screen sent the browser.
export const visits = [];
export const manifests = [];
export const stored = { install: null, setup: null };
export let cleared = 0;
export const browser = {
  origin: () => "https://chainops.test",
  leaveTo: (url) => void visits.push(url),
  clearQuery: () => void (cleared += 1),
  rememberInstall: (pending) => void (stored.install = pending),
  readInstall: () => stored.install,
  forgetInstall: () => void (stored.install = null),
  rememberSetup: (state) => void (stored.setup = state),
  readSetup: () => stored.setup,
  postManifest: (action, manifest) => void manifests.push({ action, manifest }),
};
