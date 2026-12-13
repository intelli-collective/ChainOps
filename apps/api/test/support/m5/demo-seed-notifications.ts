// M5 owns this offline inbox seed (T-M5-018 / C-01, #146): a few notifications for the seeded
// developer so the bell and inbox have something to show without running a pipeline. It is a
// module-owned extension of the #193 demo seed, so it runs after the verified baseline.
// ASSUMPTION: the rows are shaped like what `m5.deliver-notification` writes for these types. If the
// delivery handler changes what it stores, update these rows with it.
import { inArray, or } from "drizzle-orm";
import { links, type DeploymentAttemptId } from "@chainops/contracts";
import { notifications } from "../../../src/modules/m5-platform/infra/tables/notifications.table.js";
import type { DemoSeedStep } from "../../../scripts/demo-seed/provision.js";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { demoAccounts, fx } from "../fixtures/index.js";
import { demoOrgSlug } from "./demo-seed.js";
import { m1Ids } from "../stand-ins/m1/ids.js";

const id = (group: string, counter: number) =>
  `019ae000-0000-7000-8000-000000${group}${String(counter).padStart(4, "0")}`;

const orgSlug = demoOrgSlug;
const projectId = fx.project.chainVault.id;
const recipientUserId = demoAccounts.developer.id;
const deployment = id("54", 1) as DeploymentAttemptId;

/** Newest first when listed. `readAt` is not part of the fixture: opening a row changes it. */
const rows = [
  {
    id: id("52", 1),
    sourceEventId: id("53", 1),
    type: "run.awaiting_approval",
    resourceType: "run",
    resourceId: m1Ids.run128,
    title: "Approval requested",
    body: "Run #128 is waiting for your approval.",
    link: links.approval(orgSlug, projectId, 128),
    createdAt: new Date("2026-12-12T14:20:00.000Z"),
    read: false,
  },
  {
    id: id("52", 2),
    sourceEventId: id("53", 2),
    type: "run.failed",
    resourceType: "run",
    resourceId: id("04", 127),
    title: "Tests failed",
    body: "Run #127 failed its refund authorization test.",
    link: links.run(orgSlug, projectId, 127),
    createdAt: new Date("2026-12-12T11:48:00.000Z"),
    read: false,
  },
  {
    id: id("52", 3),
    sourceEventId: id("53", 3),
    type: "deployment.confirmed",
    resourceType: "deployment",
    resourceId: deployment,
    title: "Deployment confirmed",
    body: "Escrow v1.4 deployed to Sepolia.",
    link: links.deployment(orgSlug, projectId, deployment),
    createdAt: new Date("2026-12-11T14:32:00.000Z"),
    read: false,
  },
  {
    id: id("52", 4),
    sourceEventId: id("53", 4),
    type: "run.approved",
    resourceType: "run",
    resourceId: id("04", 124),
    title: "Run #124 approved",
    body: "Run #124 was approved and can be deployed.",
    link: links.run(orgSlug, projectId, 124),
    createdAt: new Date("2026-12-10T15:24:00.000Z"),
    read: true,
  },
] as const;

const ids = rows.map((row) => row.id);
const events = rows.map((row) => row.sourceEventId);

export const demoNotificationsStep: DemoSeedStep = {
  async inspect(tx: Tx) {
    // Any recipient: a row with one of our reserved ids owned by someone else is a conflict.
    const stored = await tx
      .select()
      .from(notifications)
      .where(or(inArray(notifications.id, ids), inArray(notifications.sourceEventId, events)));
    if (stored.length === 0) return "empty";
    const same = rows.every((row) => {
      const found = stored.find((s) => s.id === row.id);
      return (
        found !== undefined &&
        found.recipientUserId === recipientUserId &&
        found.sourceEventId === row.sourceEventId &&
        found.organizationId === fx.org.chainOpsTeam.id &&
        found.projectId === projectId &&
        found.type === row.type &&
        found.resourceType === row.resourceType &&
        found.resourceId === row.resourceId &&
        found.title === row.title &&
        found.body === row.body &&
        found.link === row.link
      );
    });
    return same && stored.length === rows.length ? "complete" : "conflict";
  },
  async insert(tx: Tx) {
    await tx.insert(notifications).values(
      rows.map((row) => ({
        id: row.id,
        recipientUserId,
        organizationId: fx.org.chainOpsTeam.id,
        projectId,
        type: row.type,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        title: row.title,
        body: row.body,
        link: row.link,
        sourceEventId: row.sourceEventId,
        createdAt: row.createdAt,
        readAt: row.read ? row.createdAt : null,
      })),
    );
  },
};
