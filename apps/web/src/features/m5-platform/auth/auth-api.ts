// Browser calls for M5.2.F01/F02 through the typed client (ADR-003 r4).
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { links } from "@chainops/contracts";
import {
  parseOrgSlugs,
  parseSignUpMode,
  type AuthDeps,
  type SignUpMode,
  type SignUpRequest,
} from "./auth";
import { parseMe, type Me } from "./profile";
import type { ResetDeps } from "./password-reset";
import { parseAccount, parseResendStatus, type VerifyDeps } from "./verify-email";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function check(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export async function signIn(input: { email: string; password: string }): Promise<void> {
  check(await api.POST("/api/v1/auth/sign-in", { body: input }));
}

export async function signUp(input: SignUpRequest): Promise<void> {
  check(await api.POST("/api/v1/auth/sign-up", { body: input }));
}

export async function fetchSignUpMode(): Promise<SignUpMode | undefined> {
  return parseSignUpMode(check(await api.GET("/api/v1/auth/sign-up-options")));
}

export async function signOut(): Promise<void> {
  check(await api.POST("/api/v1/auth/sign-out"));
}

export async function fetchMe(signal?: AbortSignal): Promise<Me> {
  return parseMe(check(await api.GET("/api/v1/auth/me", { signal })));
}

export async function fetchOrgSlugs(): Promise<readonly string[]> {
  return parseOrgSlugs(check(await api.GET("/api/v1/orgs")));
}

export const authDeps: AuthDeps = { signIn, signUp, fetchOrgSlugs, orgPath: links.orgProjects };

export const verifyDeps: VerifyDeps = {
  async verify(token) {
    check(await api.POST("/api/v1/auth/verify-email", { body: { token } }));
  },
  async fetchAccount() {
    return parseAccount(check(await api.GET("/api/v1/auth/me")));
  },
  async resend() {
    return parseResendStatus(check(await api.POST("/api/v1/auth/resend-verification")));
  },
};

export const resetDeps: ResetDeps = {
  async forgot(email) {
    check(await api.POST("/api/v1/auth/forgot-password", { body: { email } }));
  },
  async reset(token, password) {
    check(await api.POST("/api/v1/auth/reset-password", { body: { token, password } }));
  },
};
