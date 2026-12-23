import { setTimeout as sleep } from "node:timers/promises";
import { Logger } from "@nestjs/common";
import pg, { type PoolClient } from "pg";

const logger = new Logger("DatabasePool");

export type DatabaseRuntime = "api" | "worker" | "migrate";

const retryDelays = [500, 1_000, 2_000, 4_000, 8_000];
type ConnectCallback = Parameters<pg.Pool["connect"]>[0];

// pg-pool's message when every client stays busy for the whole connect timeout.
const poolWaitTimeout = "timeout exceeded when trying to connect";

export class DatabaseRoleError extends Error {
  override name = "DatabaseRoleError";
}

class RetryingPool extends pg.Pool {
  override connect(): Promise<PoolClient>;
  override connect(callback: ConnectCallback): void;
  override connect(callback?: ConnectCallback): Promise<PoolClient> | void {
    const connection = this.acquire();
    if (!callback) return connection;
    void connection.then(
      (client) => callback(undefined, client, client.release.bind(client)),
      (error: Error) => callback(error, undefined, () => {}),
    );
  }

  private async acquire(): Promise<PoolClient> {
    for (const delay of retryDelays) {
      try {
        return await super.connect();
      } catch (error) {
        if (!this.isRetryable(error)) throw error;
        await sleep(delay);
      }
    }
    return super.connect();
  }

  // Retries are for a database that is not reachable yet (ADR-006 rule 11). A wrong role, a
  // closed pool and a saturated pool do not recover by retrying.
  // ASSUMPTION: failing a saturated pool after one 10 s wait keeps a request within its 30 s
  // timeout (ADR-006 rule 12). If waits should be retried, drop the message check.
  private isRetryable(error: unknown): boolean {
    if (this.ending || error instanceof DatabaseRoleError) return false;
    return !(error instanceof Error && error.message === poolWaitTimeout);
  }
}

export function createDatabasePool(
  runtime: DatabaseRuntime,
  connectionString?: string,
  appPoolSize = 10,
): pg.Pool {
  const migrating = runtime === "migrate";
  const variable = migrating ? "DATABASE_MIGRATOR_URL" : "DATABASE_URL";
  const role = migrating ? "chainops_migrator" : "chainops_app";
  if (!connectionString) throw new Error(`${variable} is required`);

  const pool = new RetryingPool({
    connectionString,
    max: migrating ? 1 : appPoolSize,
    connectionTimeoutMillis: 10_000,
    statement_timeout: runtime === "api" ? 30_000 : 300_000,
    idle_in_transaction_session_timeout: 60_000,
    verify(client, done) {
      void verifyRole(client, role).then(() => done(), done);
    },
  });
  pool.on("error", () => logger.error({ event: "database.idle_connection_failed" }));
  return pool;
}

async function verifyRole(
  client: PoolClient,
  role: "chainops_app" | "chainops_migrator",
): Promise<void> {
  const { rows } = await client.query<{ current_user: string }>("SELECT current_user");
  if (rows[0]?.current_user !== role) {
    throw new DatabaseRoleError(`The database connection must use ${role}`);
  }
}
