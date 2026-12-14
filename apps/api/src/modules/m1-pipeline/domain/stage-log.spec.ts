import { describe, expect, it } from "vitest";
import { LINE_CUT_MARKER, LOG_CUT_MARKER, MAX_LOG_LINE_BYTES, StageLog } from "./stage-log.js";

describe("StageLog", () => {
  it("[AC-M1.4.F02] masks a secret echoed in two chunks before it is kept", () => {
    const log = new StageLog(1000);
    log.addSecret("fake-secret-value");
    log.write("echo fake-sec");
    log.write("ret-value\n");
    expect(log.finish()).toEqual({ text: "echo ***\n", truncated: false });
  });

  it("[AC-M1.4.F02] removes ANSI codes, also when split, and so still masks a coloured secret", () => {
    const log = new StageLog(1000);
    log.addSecret("fake-secret-value");
    log.write("\u001b[3");
    log.write("2mok\u001b[0m fake-\u001b[1msecret-value\n");
    expect(log.finish().text).toBe("ok ***\n");
  });

  it("[AC-M1.4.F02] does not hold an unfinished code without limit or lose what follows", () => {
    const log = new StageLog(1024 * 1024);
    log.write("\u001b[");
    log.write("1".repeat(2 * MAX_LOG_LINE_BYTES));
    log.write("\nafter\n");
    const { text } = log.finish();
    expect(text).toContain(LINE_CUT_MARKER);
    expect(text.endsWith("\nafter\n")).toBe(true);
  });

  it("[AC-M1.4.F02] removes short escape sequences, also when split", () => {
    const log = new StageLog(1000);
    log.addSecret("fake-secret-value");
    log.write("a\u001b7b fake-\u001b(");
    log.write("Bsecret-value\n");
    expect(log.finish().text).toBe("ab ***\n");
  });

  it("[AC-M1.4.F02] stops at the size limit with a visible marker", () => {
    const log = new StageLog(10);
    log.writeLine("1234");
    log.writeLine("5678");
    log.writeLine("too much");
    log.writeLine("x");
    expect(log.finish()).toEqual({ text: `1234\n5678\n${LOG_CUT_MARKER}`, truncated: true });
  });

  it("[AC-M1.4.F02] cuts a very long line without splitting a character", () => {
    const log = new StageLog(1024 * 1024);
    log.write("é".repeat(MAX_LOG_LINE_BYTES));
    log.write(" tail\nnext\n");
    expect(log.finish().text).toBe(
      `${"é".repeat(MAX_LOG_LINE_BYTES / 2)}${LINE_CUT_MARKER}\nnext\n`,
    );
  });

  it("[AC-M1.4.F02] keeps a last line that has no newline", () => {
    const log = new StageLog(100);
    log.write("partial");
    expect(log.finish().text).toBe("partial\n");
  });
});
