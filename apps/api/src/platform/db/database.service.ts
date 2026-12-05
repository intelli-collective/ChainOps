import type { OnApplicationShutdown } from "@nestjs/common";
import type { Tx as ContractTx } from "@chainops/contracts";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { createDatabasePool, type DatabaseRuntime } from "./database.pool.js";

export type Tx = Parameters<Parameters<NodePgDatabase["transaction"]>[0]>[0] & ContractTx;

export class DatabaseService implements OnApplicationShutdown {
  private static readonly commitCallbacks = new WeakMap<
    ContractTx,
    Map<string, () => void | Promise<void>>
  >();

  private pool?: Pool;
  private database?: NodePgDatabase;

  constructor(private readonly runtime: Exclude<DatabaseRuntime, "migrate">) {}

  private get appPool(): Pool {
    return (this.pool ??= createDatabasePool(this.runtime, process.env.DATABASE_URL));
  }

  get db(): NodePgDatabase {
    return (this.database ??= drizzle({ client: this.appPool, casing: "snake_case" }));
  }

  async connect(): Promise<void> {
    const client = await this.appPool.connect();
    client.release();
  }

  /**
   * Runs `callback` after `tx` commits. Only the transaction handed out by `withTransaction`
   * is tracked: returns false for any other one, including a nested savepoint.
   */
  static afterCommit(tx: ContractTx, key: string, callback: () => void | Promise<void>): boolean {
    const callbacks = DatabaseService.commitCallbacks.get(tx);
    callbacks?.set(key, callback);
    return callbacks !== undefined;
  }

  async withTransaction<T>(operation: (tx: Tx) => Promise<T>): Promise<T> {
    const callbacks = new Map<string, () => void | Promise<void>>();
    const value = await this.db.transaction(async (transaction) => {
      const tx = transaction as Tx;
      DatabaseService.commitCallbacks.set(tx, callbacks);
      try {
        return await operation(tx);
      } finally {
        DatabaseService.commitCallbacks.delete(tx);
      }
    });
    // A notification only accelerates pickup. Its failure cannot undo an already committed job.
    await Promise.allSettled([...callbacks.values()].map(async (callback) => callback()));
    return value;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool?.end();
  }
}
