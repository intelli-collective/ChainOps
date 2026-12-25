// Downloads one commit as a tarball (ADR-015 rule 8.2). The token goes to api.github.com only,
// and neither address is logged or kept in an error (rule 8.4).
export const SOURCE_ARCHIVE_CLIENT: unique symbol = Symbol.for("chainops.m1.SOURCE_ARCHIVE_CLIENT");

export interface SourceArchiveRequest {
  readonly token: string;
  /** `owner/name`, from the connected repository row. */
  readonly fullName: string;
  readonly commitSha: string;
  readonly maxBytes: number;
  readonly signal: AbortSignal;
}

export interface BranchHeadRequest {
  readonly token: string;
  readonly fullName: string;
  readonly branch: string;
  readonly signal: AbortSignal;
}

export interface SourceArchiveClient {
  resolveHead(request: BranchHeadRequest): Promise<string>;
  download(request: SourceArchiveRequest): Promise<Uint8Array>;
}

export class SourceUnavailableError extends Error {
  constructor(readonly reason: "not_found" | "too_large" | "unreachable") {
    super(`The source archive could not be downloaded (${reason}).`);
    this.name = "SourceUnavailableError";
  }
}

const headers = (token: string) => ({
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${token}`,
  "X-GitHub-Api-Version": "2022-11-28",
});

export class FetchSourceArchiveClient implements SourceArchiveClient {
  async resolveHead({ token, fullName, branch, signal }: BranchHeadRequest): Promise<string> {
    try {
      const response = await fetch(
        `https://api.github.com/repos/${fullName}/branches/${encodeURIComponent(branch)}`,
        { headers: headers(token), redirect: "error", signal },
      );
      if (response.status === 404) throw new SourceUnavailableError("not_found");
      if (!response.ok) throw new SourceUnavailableError("unreachable");
      const body = (await response.json()) as { commit?: { sha?: unknown } };
      const sha = body.commit?.sha;
      if (typeof sha !== "string" || !/^[0-9a-f]{40}$/.test(sha)) {
        throw new SourceUnavailableError("unreachable");
      }
      return sha;
    } catch (error) {
      if (error instanceof SourceUnavailableError) throw error;
      throw new SourceUnavailableError("unreachable");
    }
  }

  async download({
    token,
    fullName,
    commitSha,
    maxBytes,
    signal,
  }: SourceArchiveRequest): Promise<Uint8Array> {
    try {
      const first = await fetch(`https://api.github.com/repos/${fullName}/tarball/${commitSha}`, {
        headers: headers(token),
        redirect: "manual",
        signal,
      });
      if (first.status === 404 || first.status === 422) {
        throw new SourceUnavailableError("not_found");
      }
      const location = new URL(first.headers.get("location") ?? "about:blank");
      // ASSUMPTION: GitHub serves private archives from codeload.github.com with a signed query.
      if (first.status !== 302 || location.origin !== "https://codeload.github.com") {
        throw new SourceUnavailableError("unreachable");
      }
      const archive = await fetch(location.href, { redirect: "error", signal });
      // For a commit that does not exist, the API redirects and the signed address answers 404.
      if (archive.status === 404) throw new SourceUnavailableError("not_found");
      if (!archive.ok || !archive.body) throw new SourceUnavailableError("unreachable");
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const chunk of archive.body as unknown as AsyncIterable<Uint8Array>) {
        size += chunk.byteLength;
        if (size > maxBytes) throw new SourceUnavailableError("too_large");
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    } catch (error) {
      if (error instanceof SourceUnavailableError) throw error;
      // A fetch error can name the signed address, so it is not kept as the cause.
      throw new SourceUnavailableError("unreachable");
    }
  }
}
