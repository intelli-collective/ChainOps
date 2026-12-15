// ADR-015 r3.7: the sole container-create builder. Inputs are worker-owned run metadata,
// never a repository config, HTTP body, command, mount list or environment map.
import { z } from "zod";
import { NonRetryableJobError } from "../../../../platform/errors/platform.error.js";

const settingsSchema = z
  .object({
    installId: z.uuid(),
    imageRepository: z
      .string()
      .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*(?::[0-9]+)?(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)+$/),
    cpus: z
      .number()
      .positive()
      .finite()
      .max(Number.MAX_SAFE_INTEGER / 1e9),
    memoryMb: z
      .number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER / 1048576),
    pidsLimit: z.number().int().positive(),
  })
  .strict();
const runSchema = z
  .object({
    runId: z.uuid(),
    imageDigest: z.string().regex(/^sha256:[0-9a-f]{64}$/),
    deadline: z.number().int().positive().safe(),
  })
  .strict();

export type RunnerSettings = z.infer<typeof settingsSchema>;
export type RunnerRun = z.infer<typeof runSchema>;

export function containerSpec(settings: RunnerSettings, input: unknown) {
  const options = settingsSchema.safeParse(settings);
  const run = runSchema.safeParse(input);
  if (!options.success || !run.success) {
    throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid runner metadata");
  }
  const { installId, imageRepository, cpus, memoryMb, pidsLimit } = options.data;
  const { runId, imageDigest, deadline } = run.data;
  const name = `chainops-${installId}-${runId}`;
  const labels = {
    "chainops.managed": "true",
    "chainops.install_id": installId,
    "chainops.run_id": runId,
    "chainops.deadline": String(deadline),
  };
  const memory = memoryMb * 1048576;
  return {
    name,
    workspace: `${name}-workspace`,
    body: {
      Image: `${imageRepository}@${imageDigest}`,
      User: "runner",
      WorkingDir: "/workspace",
      // PID 1 reaps orphans and stays up through `kill -KILL -1` between stages (ADR-015 r4.2).
      // A signal from inside the container reaches PID 1 only if it has a handler, and `sh` sets one
      // for SIGINT, so that is ignored. Repository code can still stop the container by holding every
      // process slot until `sh` cannot start the next `sleep` (it then exits with "Cannot fork"); a
      // stopped container is an Execution error and is never retried.
      Entrypoint: ["/bin/sh", "-c"],
      Cmd: ["trap '' INT; while :; do sleep 60 & wait $!; done"],
      Env: ["HOME=/home/runner", "XDG_CACHE_HOME=/workspace/.cache"],
      Labels: labels,
      HostConfig: {
        Privileged: false,
        ReadonlyRootfs: true,
        CapDrop: ["ALL"],
        SecurityOpt: ["no-new-privileges:true"],
        NetworkMode: "none",
        IpcMode: "private",
        RestartPolicy: { Name: "no" },
        NanoCpus: Math.ceil(cpus * 1e9),
        Memory: memory,
        MemorySwap: memory,
        PidsLimit: pidsLimit,
        Ulimits: [{ Name: "nofile", Soft: 4096, Hard: 4096 }],
        Tmpfs: {
          "/tmp": "rw,noexec,nosuid,nodev,size=268435456,mode=1777",
          "/home/runner": "rw,noexec,nosuid,nodev,size=268435456,uid=10001,gid=10001,mode=0700",
        },
        Mounts: [
          { Type: "volume", Source: `${name}-workspace`, Target: "/workspace", ReadOnly: false },
        ],
      },
    },
  };
}
