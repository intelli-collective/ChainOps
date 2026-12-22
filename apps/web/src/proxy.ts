import { type NextRequest, NextResponse } from "next/server";
import { contentSecurityPolicy } from "./lib/security/content-security-policy";

/** A fresh nonce per page. Next reads it from the request header and puts it on its scripts. */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy(nonce, process.env.NODE_ENV === "development");

  const headers = new Headers(request.headers);
  headers.set("content-security-policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  return response;
}

export const config = {
  // Pages only: the API sets its own headers, and static files run no script of their own.
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico).*)"],
};
