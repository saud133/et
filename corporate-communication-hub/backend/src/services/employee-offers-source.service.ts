import type {
  EmployeeOfferCategory,
  EmployeeOfferSourceType,
  Prisma,
} from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";

const prisma = getPrisma();

export type CreateSourceInput = {
  name: string;
  url: string;
  sourceType: EmployeeOfferSourceType;
  defaultCategory?: EmployeeOfferCategory;
  city?: string | null;
  enabled?: boolean;
};

export async function listEmployeeOfferSources(organizationId: string) {
  return prisma.employeeOfferSource.findMany({
    where: { organizationId },
    orderBy: [{ enabled: "desc" }, { name: "asc" }],
  });
}

export async function getEmployeeOfferSource(organizationId: string, id: string) {
  return prisma.employeeOfferSource.findFirst({
    where: { id, organizationId },
  });
}

export async function createEmployeeOfferSource(organizationId: string, input: CreateSourceInput) {
  return prisma.employeeOfferSource.create({
    data: {
      organizationId,
      name: input.name,
      url: input.url,
      sourceType: input.sourceType,
      defaultCategory: input.defaultCategory ?? "other",
      city: input.city ?? null,
      enabled: input.enabled ?? true,
    },
  });
}

export async function patchEmployeeOfferSource(
  organizationId: string,
  id: string,
  data: Prisma.EmployeeOfferSourceUpdateInput,
) {
  const row = await getEmployeeOfferSource(organizationId, id);
  if (!row) return null;
  return prisma.employeeOfferSource.update({ where: { id }, data });
}

export async function deleteEmployeeOfferSource(organizationId: string, id: string) {
  const row = await getEmployeeOfferSource(organizationId, id);
  if (!row) return false;
  await prisma.employeeOfferSource.delete({ where: { id } });
  return true;
}

export async function listEnabledSources(organizationId: string) {
  return prisma.employeeOfferSource.findMany({
    where: { organizationId, enabled: true },
    orderBy: { name: "asc" },
  });
}
