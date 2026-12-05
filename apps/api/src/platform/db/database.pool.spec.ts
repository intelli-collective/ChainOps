import { setTimeout as sleep } from "node:timers/promises";
import pg, { type PoolClient } from "pg";
import { afterEach, expect, it, vi } from "vitest";
import { createDatabasePool, DatabaseRoleError } from "./database.pool.js";

vi.mock("node:timers/promises", () => ({ setTimeout: vi.fn() }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(sleep).mockClear();
});

function failingConnect(error: Error) {
  const promisePool: { connect(): Promise<PoolClient> } = pg.Pool.prototype;
  return vi.spyOn(promisePool, "connect").mockRejectedValue(error);
}

it("[DB-45] gives up after five retries", async () => {
  const connect = failingConnect(new Error("Connection refused"));
  const pool = createDatabasePool("api", "postgresql://localhost/test");

  await expect(pool.connect()).rejects.toThrow("Connection refused");
  expect(connect).toHaveBeenCalledTimes(6);
  expect(vi.mocked(sleep).mock.calls).toEqual([[500], [1_000], [2_000], [4_000], [8_000]]);
  await pool.end();
});

it.each([
  new DatabaseRoleError("The database connection must use chainops_app"),
  new Error("timeout exceeded when trying to connect"),
])("[DB-45] does not retry: $message", async (error) => {
  const connect = failingConnect(error);
  const pool = createDatabasePool("api", "postgresql://localhost/test");

  await expect(pool.connect()).rejects.toBe(error);
  expect(connect).toHaveBeenCalledOnce();
  expect(sleep).not.toHaveBeenCalled();
  await pool.end();
});

it("[DB-45] does not retry on a closed pool", async () => {
  const pool = createDatabasePool("api", "postgresql://localhost/test");
  await pool.end();

  await expect(pool.connect()).rejects.toThrow("after calling end");
  expect(sleep).not.toHaveBeenCalled();
});

it("[DB-45] backs off on acquisition errors and hands off the recovered client", async () => {
  const client = { release: vi.fn() } as unknown as PoolClient;
  const promisePool: { connect(): Promise<PoolClient> } = pg.Pool.prototype;
  const connect = vi
    .spyOn(promisePool, "connect")
    .mockRejectedValueOnce(new Error("Connection refused"))
    .mockRejectedValueOnce(new Error("Connection refused"))
    .mockResolvedValue(client);
  const pool = createDatabasePool("api", "postgresql://localhost/test");

  await expect(pool.connect()).resolves.toBe(client);
  expect(connect).toHaveBeenCalledTimes(3);
  expect(sleep).toHaveBeenNthCalledWith(1, 500);
  expect(sleep).toHaveBeenNthCalledWith(2, 1_000);
  await pool.end();
});
