import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readTarFiles } from "./artifact-tar.js";
import { repackSource, SourceArchiveError } from "./source-tar.js";

const limits = { maxTotalBytes: 1024 * 1024, maxFileBytes: 1024 * 1024, maxFiles: 100 };

/** A minimal ustar archive, as GitHub's tarball is after gunzip. */
function tarball(entries: Array<{ path: string; content?: string; type?: string }>): Buffer {
  const blocks = entries.map(({ path, content = "", type = "0" }) => {
    const header = Buffer.alloc(512);
    header.write(path, 0, 100);
    header.write(Buffer.byteLength(content).toString(8).padStart(11, "0"), 124);
    header.write(type, 156);
    header.write("ustar\u000000", 257);
    header.fill(" ", 148, 156);
    const sum = header.reduce((total, byte) => total + byte, 0);
    header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148);
    const data = Buffer.alloc(Math.ceil(Buffer.byteLength(content) / 512) * 512);
    data.write(content);
    return Buffer.concat([header, data]);
  });
  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

/** Path, type and owner of every header of a tar. */
function headers(tar: Buffer): Array<[string, string, number, number]> {
  const found: Array<[string, string, number, number]> = [];
  const number = (offset: number, start: number, length: number) =>
    Number.parseInt(tar.toString("ascii", offset + start, offset + start + length), 8);
  for (let offset = 0; offset < tar.length && tar[offset] !== 0;) {
    const name = tar.toString("utf8", offset, offset + 100).replace(/\0.*$/s, "");
    found.push([
      name,
      tar.toString("ascii", offset + 156, offset + 157),
      number(offset, 108, 8),
      number(offset, 116, 8),
    ]);
    offset += 512 + Math.ceil(number(offset, 124, 12) / 512) * 512;
  }
  return found;
}

describe("repackSource", () => {
  it("[AC-M1.4.F01] strips GitHub's top folder and gives every entry to the runner", () => {
    const { tar, fileCount } = repackSource(
      tarball([
        { path: "owner-repo-abc123/", type: "5" },
        { path: "owner-repo-abc123/package.json", content: "{}" },
        { path: "owner-repo-abc123/contracts/A.sol", content: "contract A {}" },
      ]),
      limits,
    );
    expect(fileCount).toBe(2);
    expect(headers(tar)).toEqual([
      ["package.json", "0", 10001, 10001],
      ["contracts", "5", 10001, 10001],
      ["contracts/A.sol", "0", 10001, 10001],
    ]);
    expect(
      readTarFiles(tar, limits).map(({ path, bytes }) => [path, Buffer.from(bytes).toString()]),
    ).toEqual([
      ["package.json", "{}"],
      ["contracts/A.sol", "contract A {}"],
    ]);
  });

  it("[AC-M1.4.F01] keeps a path longer than a tar header holds", () => {
    const long = `${"deep/".repeat(30)}A.sol`;
    const header = `path=${long}\n`;
    const record = `${header.length + 4} ${header}`;
    const { tar } = repackSource(
      tarball([
        { path: "top/pax", type: "x", content: record },
        { path: "top/short", content: "y" },
      ]),
      limits,
    );
    expect(readTarFiles(tar, limits).map((file) => file.path)).toEqual([
      long.replace(/^deep\//, ""),
    ]);
  });

  it.each([
    ["a link", [{ path: "top/link", type: "2" }]],
    ["a path that leaves the folder", [{ path: "top/../../etc/passwd", content: "x" }]],
    ["a device", [{ path: "top/dev", type: "3" }]],
  ])("[AC-M1.4.F01] refuses %s", (_name, entries) => {
    expect(() => repackSource(tarball(entries), limits)).toThrow(SourceArchiveError);
  });

  it("[AC-M1.4.F01] refuses an archive that unpacks over the cap", () => {
    const big = tarball([{ path: "top/big", content: "x".repeat(8192) }]);
    expect(() => repackSource(big, { ...limits, maxTotalBytes: 4096 })).toThrow(SourceArchiveError);
  });

  /** Files whose paths do not fit a tar header, as GitHub writes them. */
  function paxFiles(paths: readonly string[]): Buffer {
    return tarball(
      paths.flatMap((path) => {
        const body = ` path=${path}\n`;
        let length = body.length;
        while (String(length).length + body.length !== length) {
          length = String(length).length + body.length;
        }
        return [
          { path: "top/pax", type: "x", content: `${length}${body}` },
          { path: "top/short", content: "y" },
        ];
      }),
    );
  }

  it("[AC-M1.4.F01] writes each shared folder once, parents first", () => {
    const { tar } = repackSource(
      tarball([
        { path: "top/a/b/one", content: "1" },
        { path: "top/a/b/two", content: "2" },
        { path: "top/a/c/three", content: "3" },
      ]),
      limits,
    );
    expect(headers(tar).map(([name]) => name)).toEqual([
      "a",
      "a/b",
      "a/b/one",
      "a/b/two",
      "a/c",
      "a/c/three",
    ]);
  });

  it.each([
    ["deeper than the limit", [`top/${"d/".repeat(64)}f`]],
    ["longer than the limit", [`top/${`${"n".repeat(255)}/`.repeat(4)}f`]],
  ])("[AC-M1.4.F01] refuses a path %s", (_name, paths) => {
    expect(() => repackSource(paxFiles(paths), limits)).toThrow("too long or too deep");
  });

  it("[AC-M1.4.F01] accepts a path at the depth limit", () => {
    expect(repackSource(paxFiles([`top/${"d/".repeat(63)}f`]), limits).fileCount).toBe(1);
  });

  it("[AC-M1.4.F01] refuses more folders than the file cap", () => {
    const many = tarball([
      { path: "top/a/b/c/one", content: "1" },
      { path: "top/d/e/f/two", content: "2" },
    ]);
    expect(() => repackSource(many, { ...limits, maxFiles: 5 })).toThrow("too many folders");
  });

  it("[AC-M1.4.F01] refuses bytes that are not a gzip archive", () => {
    expect(() => repackSource(Buffer.from("<html>"), limits)).toThrow(SourceArchiveError);
  });
});
