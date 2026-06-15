import type { RoleCode } from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";

const prisma = getPrisma();

const ROLE_DEFAULTS: Record<RoleCode, string[]> = {
  SUPER_ADMIN: ["*"],
  ORG_ADMIN: [
    "dashboard.view",
    "inbox.view",
    "inbox.manage",
    "inbox.assign",
    "inbox.archive",
    "inbox.comment",
    "outbox.view",
    "outbox.send",
    "outbox.schedule",
    "outbox.templates",
    "campaigns.view",
    "campaigns.manage",
    "brochures.view",
    "brochures.manage",
    "reports.view",
    "reports.generate",
    "reports.export",
    "archive.view",
    "archive.search",
    "ai.use",
    "employeeOffers.view",
    "employeeOffers.manage",
    "admin.org.settings",
    "admin.users",
    "admin.integrations",
  ],
  MANAGER: [
    "dashboard.view",
    "inbox.view",
    "inbox.manage",
    "inbox.assign",
    "inbox.archive",
    "inbox.comment",
    "outbox.view",
    "outbox.send",
    "outbox.schedule",
    "outbox.templates",
    "campaigns.view",
    "campaigns.manage",
    "brochures.view",
    "brochures.manage",
    "reports.view",
    "reports.generate",
    "reports.export",
    "archive.view",
    "archive.search",
    "ai.use",
    "employeeOffers.view",
    "employeeOffers.manage",
  ],
  EMPLOYEE: [
    "dashboard.view",
    "inbox.view",
    "inbox.manage",
    "inbox.comment",
    "outbox.view",
    "outbox.send",
    "campaigns.view",
    "brochures.view",
    "reports.view",
    "archive.view",
    "ai.use",
    "employeeOffers.view",
    "employeeOffers.manage",
  ],
  VIEWER: [
    "dashboard.view",
    "inbox.view",
    "outbox.view",
    "campaigns.view",
    "reports.view",
    "archive.view",
    "employeeOffers.view",
  ],
};

export async function getEffectivePermissions(
  userId: string,
  organizationId: string,
  role: RoleCode,
): Promise<Set<string>> {
  if (role === "SUPER_ADMIN") {
    return new Set(["*"]);
  }

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: { userId, organizationId },
    },
    include: {
      role: {
        include: {
          rolePermissions: { include: { permission: true } },
        },
      },
    },
  });

  if (!membership) {
    return new Set();
  }

  const fromDb = membership.role.rolePermissions.map((rp) => rp.permission.key);

  if (fromDb.length > 0) {
    return new Set(fromDb);
  }

  return new Set(ROLE_DEFAULTS[role] ?? []);
}

export function hasPermission(granted: Set<string>, required: string): boolean {
  if (granted.has("*")) return true;
  return granted.has(required);
}
