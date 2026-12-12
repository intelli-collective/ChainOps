import { configSchema } from "../../src/platform/config/config.schema.js";

const localApi = configSchema("api", "local").shape;

export class DemoSeedConfigError extends Error {}

function invalid(name: string): Error {
  return new DemoSeedConfigError(`Invalid demo seed config: ${name}`);
}

export function loadDemoSeedConfig(env: Readonly<NodeJS.ProcessEnv>): { databaseUrl: string } {
  // Both modes must be explicit. In particular, the API's local-profile fallback
  // is insufficient authorization for this utility.
  if (env.NODE_ENV !== "development") throw invalid("NODE_ENV");
  if (env.CHAINOPS_INSTALL_PROFILE !== "local") throw invalid("CHAINOPS_INSTALL_PROFILE");
  if (env.DB_PROFILE !== "standard") throw invalid("DB_PROFILE");

  const signup = localApi.CHAINOPS_SIGNUP_MODE.safeParse(env.CHAINOPS_SIGNUP_MODE || undefined);
  if (!signup.success || signup.data !== "open") throw invalid("CHAINOPS_SIGNUP_MODE");

  const verification = localApi.CHAINOPS_EMAIL_VERIFICATION.safeParse(
    env.CHAINOPS_EMAIL_VERIFICATION || undefined,
  );
  if (!verification.success || verification.data === "required") {
    throw invalid("CHAINOPS_EMAIL_VERIFICATION");
  }

  const database = localApi.DATABASE_URL.safeParse(env.DATABASE_URL);
  if (!database.success) throw invalid("DATABASE_URL");

  const databaseUrl = database.data;
  const url = URL.parse(databaseUrl);
  // No URI options: the PostgreSQL client can use query parameters to override
  // connection fields. Reject even empty query or fragment delimiters.
  if (
    !url ||
    url.href !== databaseUrl ||
    url.hostname !== "postgres" ||
    (url.port !== "" && url.port !== "5432") ||
    url.pathname !== "/chainops" ||
    url.username !== "chainops_app" ||
    url.password === "" ||
    /[?#]/.test(databaseUrl)
  ) {
    throw invalid("DATABASE_URL");
  }
  return { databaseUrl };
}
