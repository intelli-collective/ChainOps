import type { UserId } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { SessionService } from "../../../src/modules/m5-platform/application/session.service.js";
import type { Tx } from "../../../src/platform/db/database.service.js";

export async function approvalFixtureCookie(app: INestApplication, tx: Tx, userId: UserId) {
  const session = await app.get(SessionService).createInTx(tx, userId);
  return `chainops_session=${session.token}`;
}
