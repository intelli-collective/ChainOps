import { describe, expect, it, vi } from "vitest";
import { m1Ids } from "../../../../../test/support/stand-ins/m1/ids.js";
import { RunDockerClient } from "./run-docker.client.js";
import { containerSpec, type RunnerSettings } from "./container-spec.js";

const settings: RunnerSettings = {
  installId: "00000000-0000-4000-8000-000000000000",
  imageRepository: "ghcr.io/intelli-collective/chainops-runner",
  cpus: 2,
  memoryMb: 4096,
  pidsLimit: 512,
};
const run = {
  runId: m1Ids.run128,
  imageDigest: `sha256:${"a".repeat(64)}`,
  deadline: 1_800_000_000,
};
const id = "b".repeat(64);
const spec = containerSpec(settings, run);
const json = (body: unknown) => new Response(JSON.stringify(body));
const noContent = () => new Response(null, { status: 204 });

describe("proxy-only runner client", () => {
  it("[AC-T-M1-014] creates only the labelled volume and fixed container through the proxy", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ Name: spec.workspace, Labels: spec.body.Labels }))
      .mockResolvedValueOnce(json({ Id: id }));
    const client = new RunDockerClient("tcp://run-docker-proxy:2375", settings, request);
    expect(await client.create(run)).toBe(id);
    expect(
      request.mock.calls.map(([url]) =>
        url instanceof URL ? url.href : typeof url === "string" ? url : url.url,
      ),
    ).toEqual([
      "http://run-docker-proxy:2375/v1.47/volumes/create",
      `http://run-docker-proxy:2375/v1.47/containers/create?name=${spec.name}`,
    ]);
    expect(JSON.parse(request.mock.calls[1]![1]!.body as string)).toEqual(spec.body);
    expect(request.mock.calls.every(([, options]) => options?.redirect === "error")).toBe(true);
  });

  it("[AC-T-M1-014] verifies ownership before starting or deleting; cleanup is repeatable", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ Config: { Labels: spec.body.Labels } }))
      .mockResolvedValueOnce(noContent())
      .mockResolvedValueOnce(json({ Config: { Labels: spec.body.Labels } }))
      .mockResolvedValueOnce(noContent())
      .mockResolvedValueOnce(noContent())
      .mockResolvedValueOnce(json({ Name: spec.workspace, Labels: spec.body.Labels }))
      .mockResolvedValueOnce(noContent())
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    const client = new RunDockerClient("http://proxy:2375", settings, request);
    await client.start(id, run.runId);
    await client.remove(id, run.runId);
    await client.remove(id, run.runId);
    expect(request.mock.calls.filter(([, options]) => options?.method === "DELETE")).toHaveLength(
      2,
    );
  });

  it.each(["chainops.managed", "chainops.install_id", "chainops.run_id"])(
    "[AC-T-M1-014] refuses a resource with foreign %s before mutation",
    async (key) => {
      const request = vi
        .fn<typeof fetch>()
        .mockResolvedValue(json({ Config: { Labels: { ...spec.body.Labels, [key]: "foreign" } } }));
      const client = new RunDockerClient("http://proxy:2375", settings, request);
      await expect(client.remove(id, run.runId)).rejects.toThrow("ownership mismatch");
      expect(request).toHaveBeenCalledTimes(1);
      expect(request.mock.calls[0]![1]!.method).toBe("GET");
    },
  );

  it("[AC-T-M1-014] refuses foreign/reused workspace volumes and malformed IDs", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(
      json({
        Name: spec.workspace,
        Labels: { ...spec.body.Labels, "chainops.install_id": "foreign" },
      }),
    );
    const client = new RunDockerClient("http://proxy:2375", settings, request);
    await expect(client.create(run)).rejects.toThrow("ownership mismatch");
    expect(request).toHaveBeenCalledTimes(1);
    request.mockClear();
    await expect(client.remove("../../foreign", run.runId)).rejects.toThrow("Invalid container");
    await expect(client.remove(id, "../../foreign")).rejects.toThrow("Invalid run");
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    "unix:///var/run/docker.sock",
    "file:///socket",
    "http://user:pass@proxy:2375",
    "http://proxy:2375/path?x=1",
  ])("[AC-T-M1-014] rejects direct sockets and credential/path endpoints: %s", (endpoint) => {
    expect(() => new RunDockerClient(endpoint, settings)).toThrow();
  });

  it("[AC-T-M1-014] sanitizes Docker failures and transport diagnostics", async () => {
    const request = vi.fn<typeof fetch>().mockRejectedValue(new Error("private diagnostic"));
    const client = new RunDockerClient("http://proxy:2375", settings, request);
    await expect(client.create(run)).rejects.toThrow("docker unavailable");
    request.mockResolvedValue(new Response("private diagnostic", { status: 500 }));
    await expect(client.create(run)).rejects.toThrow("docker unavailable");
  });

  describe("[#241] removeByRunId (m1.cancel-run's container lookup)", () => {
    it("finds the run's container by its ownership labels, then removes it like remove()", async () => {
      const request = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json([{ Id: id }]))
        .mockResolvedValueOnce(json({ Config: { Labels: spec.body.Labels } }))
        .mockResolvedValueOnce(noContent())
        .mockResolvedValueOnce(noContent())
        .mockResolvedValueOnce(new Response(null, { status: 404 }));
      const client = new RunDockerClient("http://proxy:2375", settings, request);
      await client.removeByRunId(run.runId);
      const [firstUrl] = request.mock.calls[0]!;
      const href =
        firstUrl instanceof URL
          ? firstUrl.href
          : firstUrl instanceof Request
            ? firstUrl.url
            : firstUrl;
      expect(href).toContain("/v1.47/containers/json?all=true&filters=");
      expect(decodeURIComponent(href)).toContain(`"chainops.run_id=${run.runId}"`);
      expect(request.mock.calls.filter(([, options]) => options?.method === "DELETE")).toHaveLength(
        1,
      );
    });

    it("is a no-op when no container carries the run's labels (between-stage cancel)", async () => {
      const request = vi.fn<typeof fetch>().mockResolvedValueOnce(json([]));
      const client = new RunDockerClient("http://proxy:2375", settings, request);
      await client.removeByRunId(run.runId);
      expect(request).toHaveBeenCalledTimes(1);
    });

    it("refuses a malformed run ID before any call", async () => {
      const request = vi.fn<typeof fetch>();
      const client = new RunDockerClient("http://proxy:2375", settings, request);
      await expect(client.removeByRunId("../../foreign")).rejects.toThrow("Invalid run ID");
      expect(request).not.toHaveBeenCalled();
    });
  });

  describe("[#240] leftovers of a dead worker", () => {
    const hrefs = (request: ReturnType<typeof vi.fn<typeof fetch>>) =>
      request.mock.calls.map(([url]) => decodeURIComponent((url as URL).href));

    it("lists the runs of this install that have a container or only a volume", async () => {
      const other = "019ae000-0000-7000-8000-000000000b01";
      const labels = spec.body.Labels;
      const request = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json([{ Labels: labels }, { Labels: { foreign: "label" } }]))
        .mockResolvedValueOnce(
          json({
            Volumes: [{ Labels: labels }, { Labels: { ...labels, "chainops.run_id": other } }],
          }),
        );
      const client = new RunDockerClient("http://proxy:2375", settings, request);
      const deadlineAt = new Date(run.deadline * 1_000);
      expect(await client.listLeftovers()).toEqual([
        { runId: run.runId, deadlineAt },
        { runId: other, deadlineAt },
      ]);
      for (const href of hrefs(request)) {
        expect(href).toContain('"chainops.managed=true"');
        expect(href).toContain(`"chainops.install_id=${settings.installId}"`);
      }
    });

    it("reads an empty install", async () => {
      const request = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json([]))
        .mockResolvedValueOnce(json({ Volumes: null }));
      const client = new RunDockerClient("http://proxy:2375", settings, request);
      expect(await client.listLeftovers()).toEqual([]);
    });

    it("removes the volume of a run that has no container", async () => {
      const request = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json([]))
        .mockResolvedValueOnce(json({ Name: spec.workspace, Labels: spec.body.Labels }))
        .mockResolvedValueOnce(noContent());
      const client = new RunDockerClient("http://proxy:2375", settings, request);
      await client.removeLeftovers(run.runId);
      expect(request.mock.calls.at(-1)?.[1]?.method).toBe("DELETE");
      expect(hrefs(request).at(-1)).toContain(`/volumes/${spec.workspace}`);
    });

    it("refuses a volume of another install", async () => {
      const foreign = { ...spec.body.Labels, "chainops.install_id": "foreign" };
      const request = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json([]))
        .mockResolvedValueOnce(json({ Name: spec.workspace, Labels: foreign }));
      const client = new RunDockerClient("http://proxy:2375", settings, request);
      await expect(client.removeLeftovers(run.runId)).rejects.toThrow("ownership mismatch");
      expect(request).toHaveBeenCalledTimes(2);
    });
  });
});
