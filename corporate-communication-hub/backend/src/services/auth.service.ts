import type { RoleCode } from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";
import { verifyPassword } from "../utils/password.js";
import { HttpError } from "../utils/HttpError.js";

const prisma = getPrisma();

export async function loginUser(input: {
  email: string;
  password: string;
  organizationId?: string;
}): Promise<{
  userId: string;
  organizationId: string | null;
  role: RoleCode | null;
  needsOrganizationPick: boolean;
  organizations: { id: string; name: string; role: RoleCode }[];
}> {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    include: {
      memberships: {
        include: { organization: true, role: true },
      },
    },
  });

  if (!user || !user.isActive) {
    throw new HttpError(401, "بيانات الدخول غير صحيحة");
  }

  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) {
    throw new HttpError(401, "بيانات الدخول غير صحيحة");
  }

  if (user.isPlatformAdmin) {
    const orgs = await prisma.organization.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    let organizationId: string | null = input.organizationId ?? null;
    if (!organizationId && orgs.length === 1) {
      organizationId = orgs[0].id;
    }
    return {
      userId: user.id,
      organizationId,
      role: "SUPER_ADMIN",
      needsOrganizationPick: !organizationId && orgs.length > 1,
      organizations: orgs.map((o) => ({ id: o.id, name: o.name, role: "SUPER_ADMIN" as RoleCode })),
    };
  }

  if (user.memberships.length === 0) {
    throw new HttpError(403, "لا يوجد انتماء لمؤسسة");
  }

  let membership = user.memberships.find((m) => m.organizationId === input.organizationId);
  if (!membership && user.memberships.length === 1) {
    membership = user.memberships[0];
  }
  if (!membership) {
    const organizations = user.memberships.map((m) => ({
      id: m.organizationId,
      name: m.organization.name,
      role: m.role.code,
    }));
    return {
      userId: user.id,
      organizationId: null,
      role: null,
      needsOrganizationPick: true,
      organizations,
    };
  }

  return {
    userId: user.id,
    organizationId: membership.organizationId,
    role: membership.role.code,
    needsOrganizationPick: false,
    organizations: [],
  };
}

export async function getSessionContext(userId: string, organizationId: string | null) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      isPlatformAdmin: true,
      locale: true,
    },
  });
  if (!user) {
    throw new HttpError(401, "جلسة غير صالحة");
  }

  let organization: { id: string; name: string; slug: string } | null = null;
  if (organizationId) {
    organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true, slug: true },
    });
    if (!organization && !user.isPlatformAdmin) {
      throw new HttpError(403, "المؤسسة غير موجودة");
    }
  }

  return { user, organization };
}
