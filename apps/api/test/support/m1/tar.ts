// A minimal tar writer for tests: the shapes `GET /containers/{id}/archive` can return, including
// the hostile ones (symlink, hard link, `..`, absolute path) that the reader must refuse.
const BLOCK = 512;
const encoder = new TextEncoder();

export interface TarEntry {
  readonly path: string;
  /** `0` regular file, `5` directory, `2` symlink, `1` hard link, `3` char device. */
  readonly type?: "0" | "5" | "2" | "1" | "3";
  readonly content?: Uint8Array | string;
  readonly linkName?: string;
  /** Write the path in a PAX `x` header instead of the ustar name field. */
  readonly pax?: boolean;
}

function field(target: Uint8Array, offset: number, length: number, text: string): void {
  target.set(encoder.encode(text).subarray(0, length), offset);
}

function header(path: string, type: string, size: number, linkName = ""): Uint8Array {
  const block = new Uint8Array(BLOCK);
  field(block, 0, 100, path);
  field(block, 100, 8, "0000644\0");
  field(block, 108, 8, "0000000\0");
  field(block, 116, 8, "0000000\0");
  field(block, 124, 12, `${size.toString(8).padStart(11, "0")}\0`);
  field(block, 136, 12, "00000000000\0");
  block.fill(0x20, 148, 156);
  field(block, 156, 1, type);
  field(block, 157, 100, linkName);
  field(block, 257, 6, "ustar\0");
  field(block, 263, 2, "00");
  let sum = 0;
  for (const byte of block) sum += byte;
  field(block, 148, 8, `${sum.toString(8).padStart(6, "0")}\0 `);
  return block;
}

function padded(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(Math.ceil(data.length / BLOCK) * BLOCK);
  out.set(data);
  return out;
}

function paxRecord(key: string, value: string): Uint8Array {
  const body = ` ${key}=${value}\n`;
  let length = body.length + 1;
  while (String(length).length + body.length !== length)
    length = String(length).length + body.length;
  return encoder.encode(`${length}${body}`);
}

export function makeTar(entries: ReadonlyArray<TarEntry>): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const entry of entries) {
    const content =
      typeof entry.content === "string"
        ? encoder.encode(entry.content)
        : (entry.content ?? new Uint8Array());
    const type = entry.type ?? "0";
    const size = type === "0" ? content.length : 0;
    if (entry.pax) {
      const record = paxRecord("path", entry.path);
      parts.push(header("PaxHeader", "x", record.length), padded(record));
      parts.push(header("pax-short-name", type, size, entry.linkName));
    } else {
      parts.push(header(entry.path, type, size, entry.linkName));
    }
    if (size > 0) parts.push(padded(content));
  }
  parts.push(new Uint8Array(BLOCK * 2));
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
