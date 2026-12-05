import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: ["./db/bootstrap-schema.ts", "./src/modules/*/infra/tables/*.table.ts"],
  out: "./db/migrations",
  dialect: "postgresql",
  casing: "snake_case",
  migrations: { schema: "drizzle", table: "__drizzle_migrations", prefix: "index" },
});
