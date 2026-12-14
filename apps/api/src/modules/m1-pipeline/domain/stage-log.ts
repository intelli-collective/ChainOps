// The log of one run stage before it is stored (ADR-015 rules 6, 9 and 10.1): ANSI codes removed,
// secrets masked, long lines cut and the size capped with a visible marker. The unmasked text is
// never stored.
import { StreamMasker } from "../../../platform/logging/stream-mask.js";

export const MAX_LOG_LINE_BYTES = 4096;
export const LINE_CUT_MARKER = " [line truncated]";
export const LOG_CUT_MARKER = "[log truncated: size limit reached]\n";

// CSI, OSC and the other escape sequences (`ESC [ -/]* [0-~]`, such as `ESC 7` and `ESC ( B`).
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const ANSI = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\)|[ -/]*[0-Z\\-~])/g;
// An escape sequence that the next chunk may complete. Every part is bounded: output that never
// ends its code must not be held without limit, so past the bound it is kept as text.
// eslint-disable-next-line no-control-regex
const ANSI_PARTIAL = /\u001b(?:\[[0-?]{0,256}[ -/]{0,16}|\][^\u0007\u001b]{0,256}|[ -/]{0,16})?$/;

export interface FinishedStageLog {
  readonly text: string;
  readonly truncated: boolean;
}

/** Cuts `line` to at most `maxBytes` of UTF-8 without splitting a character. */
function cutToBytes(line: string, maxBytes: number): string {
  const bytes = Buffer.from(line, "utf8");
  if (bytes.length <= maxBytes) return line;
  let end = maxBytes;
  while (end > 0 && ((bytes[end] ?? 0) & 0xc0) === 0x80) end -= 1;
  return bytes.subarray(0, end).toString("utf8");
}

export class StageLog {
  private readonly masker = new StreamMasker();
  private escape = "";
  private line = "";
  private lineCut = false;
  private readonly lines: string[] = [];
  private size = 0;
  private truncated = false;

  constructor(private readonly maxBytes: number) {}

  /** Call before writing output that may contain the value. */
  addSecret(secret: string): void {
    this.masker.add(secret);
  }

  write(chunk: string): void {
    let text = this.escape + chunk;
    const partial = ANSI_PARTIAL.exec(text);
    this.escape = partial ? partial[0] : "";
    if (partial) text = text.slice(0, partial.index);
    this.append(this.masker.push(text.replace(ANSI, "")));
  }

  writeLine(text: string): void {
    this.write(`${text}\n`);
  }

  finish(): FinishedStageLog {
    this.escape = "";
    this.append(this.masker.flush());
    if (this.line !== "" || this.lineCut) this.endLine();
    const marker = this.truncated ? LOG_CUT_MARKER : "";
    return { text: this.lines.join("") + marker, truncated: this.truncated };
  }

  private append(text: string): void {
    const parts = text.split("\n");
    for (const [index, part] of parts.entries()) {
      if (index > 0) this.endLine();
      if (this.lineCut) continue;
      this.line += part;
      // Keep memory bounded when a program never ends its line.
      if (Buffer.byteLength(this.line) > MAX_LOG_LINE_BYTES) {
        this.line = cutToBytes(this.line, MAX_LOG_LINE_BYTES);
        this.lineCut = true;
      }
    }
  }

  private endLine(): void {
    const line = `${this.line}${this.lineCut ? LINE_CUT_MARKER : ""}\n`;
    this.line = "";
    this.lineCut = false;
    if (this.truncated) return;
    const bytes = Buffer.byteLength(line);
    if (this.size + bytes > this.maxBytes) {
      this.truncated = true;
      return;
    }
    this.lines.push(line);
    this.size += bytes;
  }
}
