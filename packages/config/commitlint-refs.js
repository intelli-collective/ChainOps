// The "Refs #<issue>" footer check used by commitlint (ADR-030 rule 2.1).
const SCISSORS = /^# -+ >8 -+$/m;
const REFS = /^Refs #\d+$/;
const TRAILER = /^(BREAKING CHANGE: |[A-Za-z][\w-]*(: | #))/;

/**
 * True when the reference is among the trailer lines that end the message.
 *
 * @param {string} message raw commit message, possibly with git's comment lines
 */
export function hasRefsFooter(message) {
  const lines = message
    .split(SCISSORS)[0]
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line !== "" && !line.startsWith("#"));
  for (const line of lines.reverse()) {
    if (REFS.test(line)) return true;
    if (!TRAILER.test(line)) return false;
  }
  return false;
}
