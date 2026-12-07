"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { pollingOptions, type PollingOptions } from "#polling/options";

const visible = () => document.visibilityState === "visible";
const serverVisible = () => false;
function subscribe(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

export function usePolling<T>(options: PollingOptions<T>) {
  useSyncExternalStore(subscribe, visible, serverVisible);
  return useQuery(pollingOptions(options, () => typeof document !== "undefined" && visible()));
}
