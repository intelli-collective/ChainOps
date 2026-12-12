// The only place where the GitHub screens leave the page or touch session storage.
import {
  parsePendingInstall,
  PENDING_INSTALL_KEY,
  PENDING_SETUP_KEY,
  type PendingInstall,
} from "./github";

export const browser = {
  origin: () => window.location.origin,
  leaveTo: (url: string) => window.location.assign(url),
  /** Removes the one-time code and state from the address bar and the history entry. */
  clearQuery: () => window.history.replaceState(null, "", window.location.pathname),
  /** Session storage: this tab only, gone when it closes. Holds no credential of ours. */
  rememberInstall: (pending: PendingInstall) =>
    window.sessionStorage.setItem(PENDING_INSTALL_KEY, JSON.stringify(pending)),
  readInstall: () => parsePendingInstall(window.sessionStorage.getItem(PENDING_INSTALL_KEY)),
  forgetInstall: () => window.sessionStorage.removeItem(PENDING_INSTALL_KEY),
  rememberSetup: (state: string) => window.sessionStorage.setItem(PENDING_SETUP_KEY, state),
  readSetup: () => window.sessionStorage.getItem(PENDING_SETUP_KEY),
  /** The manifest flow needs a real form POST to GitHub, not a fetch. */
  postManifest(action: string, manifest: unknown) {
    const form = document.createElement("form");
    form.method = "post";
    form.action = action;
    const field = document.createElement("input");
    field.type = "hidden";
    field.name = "manifest";
    field.value = JSON.stringify(manifest);
    form.append(field);
    document.body.append(form);
    form.submit();
  },
};
