import type { OnApplicationShutdown } from "@nestjs/common";
import type { Tx as ContractTx } from "@chainops/contracts";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { createDatabasePool, type DatabaseRuntime } from "./database.pool.js";

export type Tx = Parameters<Parameters<NodePgDatabase["transaction"]>[0]>[0] & ContractTx;

export class DatabaseService implements OnApplicationShutdown {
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

  withTransaction<T>(operation: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction((transaction) => operation(transaction as Tx));
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool?.end();
  }
}
