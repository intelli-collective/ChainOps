// The sole exec-create builder (ADR-015 rules 4, 5.1 and 9.1). The socket proxy does not filter
// request bodies and exec create accepts `Privileged` and `User`, so both are fixed here. A command
// comes from the project's pipeline settings and only ever runs inside the run container.
import { posix } from "node:path";
import { z } from "zod";
import { NonRetryableJobError } from "../../../../platform/errors/platform.error.js";
import { isRootDirectory } from "../../domain/root-directory.js";

// Names that would change how `chainops-stage` checks the compiler cache before the command runs.
const RESERVED_ENV = /^(?:HOME|PATH|XDG_CACHE_HOME|LD_.*|PYTHON.*)$/;

const commandSchema = z
  .object({
    command: z
      .string()
      .min(1)
      .max(500)
      .regex(/^\P{Cc}+$/u),
    rootDirectory: z.string().refine(isRootDirectory),
    env: z.record(
      z
        .string()
        .regex(/^[A-Za-z_][A-Za-z0-9_]{0,127}$/)
        .refine((name) => !RESERVED_ENV.test(name)),
      z.string().regex(/^[^\0]*$/),
    ),
  })
  .strict();

export type StageCommand = z.infer<typeof commandSchema>;

const fixed = {
  AttachStdin: false,
  AttachStdout: true,
  AttachStderr: true,
  Tty: false,
  Privileged: false,
  User: "runner",
} as const;

export function stageExecSpec(input: unknown) {
  const parsed = commandSchema.safeParse(input);
  if (!parsed.success) {
    throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid stage command");
  }
  const { command, rootDirectory, env } = parsed.data;
  return {
    ...fixed,
    WorkingDir: posix.join("/workspace", rootDirectory),
    // npm's default cache is in the small in-memory home folder.
    Env: [
      ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
      "npm_config_cache=/workspace/.npm",
    ],
    Cmd: ["/usr/local/bin/chainops-stage", "/bin/sh", "-c", command],
  };
}

/** Removes what repository code left running between stages (ADR-015 rule 4.2). */
export function killExecSpec() {
  return { ...fixed, WorkingDir: "/", Env: [], Cmd: ["/bin/sh", "-c", "kill -KILL -1"] };
}

export type ExecSpec = ReturnType<typeof stageExecSpec> | ReturnType<typeof killExecSpec>;
