import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UnreadableGovernanceError,
  parseSelfApproval,
  parseSelfApprovalAccess,
} from "./governance.ts";

test("[AC-M5.4.G01-02] reads the self-approval setting from the API answer", () => {
  assert.equal(parseSelfApproval({ allowSelfApproval: true }), true);
  assert.equal(parseSelfApproval({ allowSelfApproval: false }), false);
});

test("[AC-M5.4.G01-02] an unreadable answer is an error, never a guessed value", () => {
  for (const data of [undefined, null, [], {}, { allowSelfApproval: "yes" }]) {
    assert.throws(() => parseSelfApproval(data), UnreadableGovernanceError);
  }
});

const item = (over) => ({
  action: "project.selfApproval.edit",
  visibility: "shown",
  reason: null,
  ...over,
});

test("[AC-M5.4.G01-05] only a shown action lets the person change the switch", () => {
  assert.deepEqual(parseSelfApprovalAccess({ items: [item()] }), {
    visibility: "shown",
    reason: null,
  });
  assert.deepEqual(
    parseSelfApprovalAccess({
      items: [
        item({
          visibility: "disabled",
          reason: { code: "ROLE_INSUFFICIENT", message: "PM only." },
        }),
      ],
    }),
    { visibility: "disabled", reason: "PM only." },
  );
});

test("[AC-M5.4.G01-05] a missing, hidden or unreadable entry counts as hidden", () => {
  const hidden = { visibility: "hidden", reason: null };
  assert.deepEqual(parseSelfApprovalAccess({ items: [item({ visibility: "hidden" })] }), hidden);
  assert.deepEqual(parseSelfApprovalAccess({ items: [item({ action: "run.approve" })] }), hidden);
  assert.deepEqual(parseSelfApprovalAccess({ items: [item({ visibility: "other" })] }), hidden);
  assert.deepEqual(parseSelfApprovalAccess(null), hidden);
  assert.deepEqual(parseSelfApprovalAccess({}), hidden);
});
