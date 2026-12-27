// Worker-only adapter. There is no generic Docker request API and no raw socket support.
import { z } from "zod";
import {
  NonRetryableJobError,
  UnavailableError,
} from "../../../../platform/errors/platform.error.js";
import { containerSpec, type RunnerRun, type RunnerSettings } from "./container-spec.js";
import { killExecSpec, type ExecSpec } from "./exec-spec.js";
import {
  BUILD_NETWORK_LABEL,
  BUILD_NETWORK_ROLE,
  buildNetworkName,
  connectBody,
  createNetworkBody,
  disconnectBody,
} from "./network-spec.js";
import { openExecStream, readExecOutput, type OpenExecStream } from "./exec-stream.js";

const labelsSchema = z.record(z.string(), z.string());
const inspectSchema = z.object({ Config: z.object({ Labels: labelsSchema }) });
const volumeSchema = z.object({ Name: z.string(), Labels: labelsSchema });
const createdSchema = z.object({ Id: z.string().regex(/^[0-9a-f]{64}$/) });
const networkSchema = z.object({
  Id: z.string().regex(/^[0-9a-f]{64}$/),
  Driver: z.string(),
  Labels: z.record(z.string(), z.string()).nullable(),
});
const attachedSchema = z.object({
  NetworkSettings: z.object({ Networks: z.record(z.string(), z.unknown()).nullable() }),
});
const exitSchema = z.object({ Running: z.boolean(), ExitCode: z.number().int() });
type Fetch = typeof globalThis.fetch;

/** The folder is bigger than the limit; the download was stopped (ADR-015 rule 11). */
export class ArchiveTooLargeError extends Error {
  constructor() {
    super("The archive is larger than the limit.");
    this.name = "ArchiveTooLargeError";
  }
}

export interface LeftoverRun {
  readonly runId: string;
  readonly deadlineAt: Date;
}

export class RunDockerClient {
  private readonly endpoint: URL;

  constructor(
    endpoint: string,
    private readonly settings: RunnerSettings,
    private readonly request: Fetch = globalThis.fetch,
    private readonly openStream: OpenExecStream = openExecStream,
    /** Name of the egress-only network of the Build stage (ADR-015 rule 7.2). */
    private readonly buildNetwork?: string,
  ) {
    let url: URL;
    try {
      url = new URL(endpoint.replace(/^tcp:/, "http:"));
    } catch {
      throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid socket-proxy endpoint");
    }
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      throw new NonRetryableJobError(
        "PLATFORM_VALIDATION_FAILED",
        "A socket-proxy HTTP endpoint is required",
      );
    }
    this.endpoint = url;
  }

  async create(input: RunnerRun): Promise<string> {
    const spec = containerSpec(this.settings, input);
    const volume = this.decode(
      volumeSchema,
      await this.call("POST", "/volumes/create", {
        Name: spec.workspace,
        Driver: "local",
        Labels: spec.body.Labels,
      }),
    );
    this.assertOwned(volume.Labels, input.runId);
    if (volume.Name !== spec.workspace) throw new UnavailableError("docker");
    const created = this.decode(
      createdSchema,
      await this.call("POST", `/containers/create?name=${spec.name}`, spec.body),
    );
    // Ambiguous transport failures leave labelled resources for cleanup/reconciliation;
    // never create an unlabelled resource or delete another concurrent worker's container.
    return created.Id;
  }

  async start(id: string, runId: string): Promise<void> {
    this.assertId(id);
    await this.inspectOwned(id, runId);
    await this.call("POST", `/containers/${id}/start`, undefined, [204, 304]);
  }

  /** Unpacks `tar` into the run's `/workspace` volume (ADR-015 rule 8.2). */
  async putArchive(id: string, runId: string, tar: Uint8Array, signal: AbortSignal): Promise<void> {
    this.assertId(id);
    await this.inspectOwned(id, runId);
    let response: Response;
    try {
      response = await this.request(
        new URL(`/v1.47/containers/${id}/archive?path=%2Fworkspace`, this.endpoint),
        {
          method: "PUT",
          headers: { "content-type": "application/x-tar" },
          body: tar as Uint8Array<ArrayBuffer>,
          signal,
          redirect: "error",
        },
      );
      await response.body?.cancel();
    } catch {
      throw new UnavailableError("docker");
    }
    if (response.status !== 200) throw new UnavailableError("docker");
  }

  /**
   * Reads one folder of the workspace as a tar (ADR-015 rule 11.1). Stops reading when `maxBytes`
   * is passed, without keeping the rest. `undefined` when the folder does not exist. A symlink
   * comes back as a symlink entry, which the tar reader refuses.
   */
  async getArchive(
    id: string,
    runId: string,
    path: string,
    maxBytes: number,
    signal: AbortSignal,
  ): Promise<Uint8Array | undefined> {
    this.assertId(id);
    await this.inspectOwned(id, runId);
    if (!/^\/workspace\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+$/.test(path) || path.includes("..")) {
      throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid archive path");
    }
    let response: Response;
    try {
      response = await this.request(
        new URL(`/v1.47/containers/${id}/archive?path=${encodeURIComponent(path)}`, this.endpoint),
        { method: "GET", signal, redirect: "error" },
      );
    } catch {
      throw new UnavailableError("docker");
    }
    if (response.status === 404) {
      await response.body?.cancel();
      return undefined;
    }
    if (response.status !== 200 || !response.body) throw new UnavailableError("docker");
    const reader = response.body.getReader() as {
      read: () => Promise<{ done: boolean; value?: Uint8Array }>;
      cancel: () => Promise<void>;
    };
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) throw new UnavailableError("docker");
        size += value.byteLength;
        if (size > maxBytes) {
          await reader.cancel();
          throw new ArchiveTooLargeError();
        }
        chunks.push(value);
      }
    } catch (error) {
      if (error instanceof ArchiveTooLargeError) throw error;
      throw new UnavailableError("docker");
    }
    return Buffer.concat(chunks);
  }

  /**
   * Runs one fixed-shape command and returns its exit code. When `signal` aborts, the command is
   * still running: the caller kills it by removing the container.
   */
  async exec(
    id: string,
    runId: string,
    spec: ExecSpec,
    onOutput: (text: string) => void,
    signal: AbortSignal,
  ): Promise<number> {
    this.assertId(id);
    await this.inspectOwned(id, runId);
    const created = this.decode(
      createdSchema,
      await this.call("POST", `/containers/${id}/exec`, spec),
    );
    try {
      const url = new URL(`/v1.47/exec/${created.Id}/start`, this.endpoint);
      await readExecOutput(await this.openStream(url, signal), onOutput);
    } catch {
      throw new UnavailableError("docker");
    }
    const state = this.decode(exitSchema, await this.call("GET", `/exec/${created.Id}/json`));
    // A stream that ended early must not pass as a finished command.
    if (signal.aborted || state.Running) throw new UnavailableError("docker");
    return state.ExitCode;
  }

  /**
   * Gives the container the Build network. A container made with `NetworkMode: none` cannot join
   * a second network, so `none` is left first. The network must be a bridge with the Build label.
   */
  async attachBuildNetwork(id: string, runId: string): Promise<void> {
    this.assertId(id);
    await this.inspectOwned(id, runId);
    if (this.buildNetwork === undefined) throw new UnavailableError("docker");
    const name = buildNetworkName(this.buildNetwork);
    let found = await this.call("GET", `/networks/${name}`, undefined, [200, 404]);
    if (found === undefined) {
      // 409: another worker created it first. Read it back below either way.
      await this.call("POST", "/networks/create", createNetworkBody(name), [201, 409]);
      found = await this.call("GET", `/networks/${name}`);
    }
    const network = this.decode(networkSchema, found);
    if (
      network.Driver !== "bridge" ||
      network.Labels?.[BUILD_NETWORK_LABEL] !== BUILD_NETWORK_ROLE
    ) {
      throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Not a Build network");
    }
    if ((await this.networkNames(id)).includes("none")) {
      await this.call("POST", "/networks/none/disconnect", disconnectBody(id), [200]);
    }
    await this.call("POST", `/networks/${network.Id}/connect`, connectBody(id), [200]);
  }

  /** Removes every network from the container and checks that none is left (ADR-015 rule 7.3). */
  async detachNetworks(id: string, runId: string): Promise<void> {
    this.assertId(id);
    await this.inspectOwned(id, runId);
    for (const name of await this.attachedNetworks(id)) {
      await this.call(
        "POST",
        `/networks/${encodeURIComponent(name)}/disconnect`,
        disconnectBody(id),
        [200],
      );
    }
    // A 200 from the daemon is not proof: read the container back.
    if ((await this.attachedNetworks(id)).length > 0) throw new UnavailableError("docker");
  }

  private async networkNames(id: string): Promise<string[]> {
    const state = this.decode(attachedSchema, await this.call("GET", `/containers/${id}/json`));
    return Object.keys(state.NetworkSettings.Networks ?? {});
  }

  private async attachedNetworks(id: string): Promise<string[]> {
    return (await this.networkNames(id)).filter((name) => name !== "none");
  }

  /** Kills what a stage left running. The exit code says nothing: nothing to kill is not an error. */
  async killProcesses(id: string, runId: string): Promise<void> {
    await this.exec(id, runId, killExecSpec(), () => undefined, AbortSignal.timeout(10_000));
  }

  async remove(id: string, runId: string): Promise<void> {
    this.assertId(id);
    this.assertRunId(runId);
    const inspected = await this.inspectOwned(id, runId, true);
    if (inspected) {
      await this.call("POST", `/containers/${id}/stop?t=0`, undefined, [204, 304, 404]);
      await this.call("DELETE", `/containers/${id}?v=true`, undefined, [204, 404]);
    }
    await this.removeWorkspace(runId);
  }

  private async removeWorkspace(runId: string): Promise<void> {
    const name = `chainops-${this.settings.installId}-${runId}-workspace`;
    const volume = await this.call("GET", `/volumes/${name}`, undefined, [200, 404]);
    if (volume !== undefined) {
      const parsed = this.decode(volumeSchema, volume);
      this.assertOwned(parsed.Labels, runId);
      if (parsed.Name !== name) throw new UnavailableError("docker");
      await this.call("DELETE", `/volumes/${name}`, undefined, [204, 404]);
    }
  }

  /**
   * m1.cancel-run has no container ID (it is only ever held in the executor's in-memory
   * closure, never persisted), so it finds the run's container by its ownership labels
   * instead (ADR-015 r10.2). A run with no container running yet is a no-op: the executor's
   * own cancellation check catches that case between stages.
   */
  async removeByRunId(runId: string): Promise<void> {
    this.assertRunId(runId);
    const filters = JSON.stringify({
      label: [
        "chainops.managed=true",
        `chainops.install_id=${this.settings.installId}`,
        `chainops.run_id=${runId}`,
      ],
    });
    const found = this.decode(
      z.array(z.object({ Id: z.string() })),
      (await this.call(
        "GET",
        `/containers/json?all=true&filters=${encodeURIComponent(filters)}`,
      )) ?? [],
    );
    for (const { Id } of found) {
      this.assertId(Id);
      await this.remove(Id, runId);
    }
  }

  /**
   * Removes everything a dead worker can leave for one run. Unlike `removeByRunId`, it also takes
   * the volume of a run that has no container, so call it only when no worker still runs the run.
   */
  async removeLeftovers(runId: string): Promise<void> {
    await this.removeByRunId(runId);
    await this.removeWorkspace(runId);
  }

  /** The runs of this install that still have a container or a workspace volume (ADR-015 r10.3). */
  async listLeftovers(): Promise<LeftoverRun[]> {
    const filters = encodeURIComponent(
      JSON.stringify({
        label: ["chainops.managed=true", `chainops.install_id=${this.settings.installId}`],
      }),
    );
    const containers = this.decode(
      z.array(z.object({ Labels: labelsSchema })),
      (await this.call("GET", `/containers/json?all=true&filters=${filters}`)) ?? [],
    );
    const volumes = this.decode(
      z.object({ Volumes: z.array(z.object({ Labels: labelsSchema })).nullable() }),
      await this.call("GET", `/volumes?filters=${filters}`),
    );
    const found = new Map<string, LeftoverRun>();
    for (const { Labels } of [...containers, ...(volumes.Volumes ?? [])]) {
      const runId = z.uuid().safeParse(Labels["chainops.run_id"]);
      const deadline = z.coerce.number().int().positive().safeParse(Labels["chainops.deadline"]);
      // Only containerSpec writes these labels; anything else is not ours to remove.
      if (!runId.success || !deadline.success) continue;
      found.set(runId.data, { runId: runId.data, deadlineAt: new Date(deadline.data * 1_000) });
    }
    return [...found.values()];
  }

  private async inspectOwned(id: string, runId: string, missingOk = false) {
    this.assertRunId(runId);
    const response = await this.call(
      "GET",
      `/containers/${id}/json`,
      undefined,
      missingOk ? [200, 404] : [200],
    );
    if (response === undefined) return false;
    this.assertOwned(this.decode(inspectSchema, response).Config.Labels, runId);
    return true;
  }

  private assertOwned(labels: Record<string, string>, runId: string): void {
    if (
      labels["chainops.managed"] !== "true" ||
      labels["chainops.install_id"] !== this.settings.installId ||
      labels["chainops.run_id"] !== runId
    ) {
      throw new NonRetryableJobError(
        "PLATFORM_VALIDATION_FAILED",
        "Runner resource ownership mismatch",
      );
    }
  }

  private decode<T>(schema: z.ZodType<T>, value: unknown): T {
    const result = schema.safeParse(value);
    if (!result.success) throw new UnavailableError("docker");
    return result.data;
  }

  private assertRunId(id: string): void {
    if (!z.uuid().safeParse(id).success)
      throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid run ID");
  }

  private assertId(id: string): void {
    if (!/^[0-9a-f]{64}$/.test(id))
      throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid container ID");
  }

  private async call(
    method: string,
    path: string,
    body?: unknown,
    accepted = [200, 201, 204],
  ): Promise<unknown> {
    try {
      const response = await this.request(new URL(`/v1.47${path}`, this.endpoint), {
        method,
        headers: { "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(10_000),
        redirect: "error",
      });
      if (!accepted.includes(response.status)) throw new UnavailableError("docker");
      if (response.status === 404 || response.status === 204 || response.status === 304)
        return undefined;
      // Docker diagnostics can contain command/env values. Never expose response bodies in errors.
      const reader = response.body?.getReader() as
        | {
            read: () => Promise<{ done: boolean; value?: Uint8Array }>;
            cancel: () => Promise<void>;
          }
        | undefined;
      if (!reader) throw new UnavailableError("docker");
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) throw new UnavailableError("docker");
        size += value.byteLength;
        if (size > 1048576) {
          await reader.cancel();
          throw new UnavailableError("docker");
        }
        chunks.push(value);
      }
      // Network connect and disconnect answer 200 with no body.
      if (size === 0) return undefined;
      return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
    } catch {
      throw new UnavailableError("docker");
    }
  }
}
