"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchMe } from "./auth-api";

// The key names the resource; sign-out is a full page load, so no cache outlives the account.
export const meKey = ["m5", "auth", "me"] as const;

/** The signed-in user's name and e-mail, for the profile menu (display only). */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: ({ signal }) => fetchMe(signal),
    staleTime: 60_000,
  });
}
