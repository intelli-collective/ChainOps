/**
 * Masks secret values in run output that arrives in chunks (ADR-015 rule 9.2, LOG-10). Unlike
 * `maskSecrets` (platform log lines), a value can be split across two chunks, the limit is 4
 * characters, and the base64 and URL-encoded forms are masked too.
 */
export const RUN_LOG_MASK = "***";

const MIN_RUN_SECRET_LENGTH = 4;

export class StreamMasker {
  private readonly forms = new Set<string>();
  private longest = 0;
  private buffer = "";
  /** Buffer offset up to which a match that started earlier still covers the text. */
  private covered = 0;
  private inMask = false;

  /** Add secrets before the output that may contain them arrives. */
  add(secret: string): void {
    if (secret.length < MIN_RUN_SECRET_LENGTH) return;
    const bytes = Buffer.from(secret, "utf8");
    for (const form of [
      secret,
      bytes.toString("base64"),
      bytes.toString("base64url"),
      encodeURIComponent(secret),
    ]) {
      this.forms.add(form);
      this.longest = Math.max(this.longest, form.length);
    }
  }

  /** Returns the text that is now safe to keep; the rest waits for the next chunk. */
  push(chunk: string): string {
    this.buffer += chunk;
    // A match that starts before `cut` is complete in the buffer.
    return this.release(this.buffer.length - Math.max(0, this.longest - 1));
  }

  flush(): string {
    return this.release(this.buffer.length);
  }

  private release(cut: number): string {
    if (cut <= 0) return "";
    const starts = new Map<number, number>();
    for (const form of this.forms) {
      let at = this.buffer.indexOf(form);
      while (at !== -1 && at < cut) {
        starts.set(at, Math.max(starts.get(at) ?? 0, at + form.length));
        at = this.buffer.indexOf(form, at + 1);
      }
    }
    let out = "";
    for (let i = 0; i < cut; i += 1) {
      this.covered = Math.max(this.covered, starts.get(i) ?? 0);
      if (i < this.covered) {
        if (!this.inMask) out += RUN_LOG_MASK;
        this.inMask = true;
      } else {
        out += this.buffer[i];
        this.inMask = false;
      }
    }
    this.buffer = this.buffer.slice(cut);
    this.covered = Math.max(0, this.covered - cut);
    return out;
  }
}
