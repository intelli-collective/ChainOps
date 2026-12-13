"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronUp, LogOut } from "lucide-react";
import { initials, performSignOut, signOut, useMe, type Me } from "#m5/auth";
import styles from "./shell.module.css";

/**
 * Profile menu at the foot of the sidebar (Figma 6290:44560; the trigger is in frame 6290:40484).
 * Display and sign-out only: the API stays the authority on who the user is.
 */
export function ProfileMenuView({
  user,
  signOut: endSession,
  navigate,
  reload,
}: {
  readonly user: Me | null;
  readonly signOut: () => Promise<void>;
  readonly navigate: (path: string) => void;
  readonly reload: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const item = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const close = (restoreFocus: boolean) => {
    setOpen(false);
    setFailure(null);
    if (restoreFocus) trigger.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    item.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Only while open: inside the mobile drawer (a modal <dialog>) the browser would otherwise
      // also close the drawer. Closed, the key is left alone.
      event.preventDefault();
      close(true);
    };
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  // Back after sign-out: a page restored from the back/forward cache is not fetched again, so it
  // could show protected data. Reloading asks the API, which answers 401 and opens sign-in.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) reload();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [reload]);

  const onSignOut = async () => {
    if (pending) return;
    setPending(true);
    setFailure(null);
    const outcome = await performSignOut({ signOut: endSession, navigate });
    // On success the page is navigating away; leave the button disabled until it does.
    if (!outcome.ok) {
      setPending(false);
      setFailure(outcome.message);
    }
  };

  const label = user?.fullName ?? "Account";
  return (
    <div
      ref={root}
      className={styles.profile}
      onBlur={(event) => {
        // Tabbing to something outside the menu closes it. A null target (a click on plain text
        // inside, or the browser window losing focus) keeps it open.
        const next = event.relatedTarget as Node | null;
        if (open && next && !root.current?.contains(next)) close(false);
      }}
    >
      {open && (
        <div className={styles.profileMenu}>
          {user && (
            <div className={styles.profileIdentity}>
              <span className={styles.avatarLarge} aria-hidden="true">
                {initials(user.fullName)}
              </span>
              <span>
                <strong>{user.fullName}</strong>
                <small>{user.email}</small>
              </span>
            </div>
          )}
          <div id={menuId} role="menu" aria-label="Profile">
            <button
              ref={item}
              role="menuitem"
              className={styles.signOut}
              disabled={pending}
              onClick={() => void onSignOut()}
            >
              <LogOut size={18} aria-hidden="true" />
              Sign out
            </button>
          </div>
          {failure && (
            <p role="alert" className={styles.profileError}>
              {failure}
            </p>
          )}
        </div>
      )}
      <button
        ref={trigger}
        className={styles.profileTrigger}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
      >
        <span className={styles.avatar} aria-hidden="true">
          {user ? initials(user.fullName) : "?"}
        </span>
        <span className={styles.profileName}>{label}</span>
        <ChevronUp size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Connected menu used by the project and organization shells. */
export function ProfileMenu() {
  const me = useMe();
  return (
    <ProfileMenuView
      user={me.data ?? null}
      signOut={signOut}
      navigate={(path) => window.location.assign(path)}
      reload={() => window.location.reload()}
    />
  );
}
