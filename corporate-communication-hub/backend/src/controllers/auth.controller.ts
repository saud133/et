import type { Request, Response } from "express";
import type { RoleCode } from "@prisma/client";
import { z } from "zod";
import { getPrisma } from "../lib/prisma.js";
import { loginUser, getSessionContext } from "../services/auth.service.js";
import { HttpError } from "../utils/HttpError.js";
import { issueCsrfToken } from "../middleware/csrfMiddleware.js";

const prisma = getPrisma();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  organizationId: z.string().optional(),
});

const selectOrgSchema = z.object({
  organizationId: z.string(),
});

export async function postLogin(req: Request, res: Response): Promise<void> {
  const body = loginSchema.parse(req.body);
  const result = await loginUser(body);

  req.session.userId = result.userId;

  if (result.needsOrganizationPick) {
    delete req.session.organizationId;
    delete req.session.role;
    const csrfToken = issueCsrfToken(req);
    res.json({
      needsOrganizationPick: true,
      organizations: result.organizations,
      csrfToken,
    });
    return;
  }

  if (!result.organizationId || !result.role) {
    throw new HttpError(500, "تعذر إكمال تسجيل الدخول");
  }

  req.session.organizationId = result.organizationId;
  req.session.role = result.role;

  const csrfToken = issueCsrfToken(req);
  res.json({
    ok: true,
    csrfToken,
    user: await buildUserPayload(req.session.userId!, req.session.organizationId!),
  });
}

export async function postSelectOrganization(req: Request, res: Response): Promise<void> {
  if (!req.session.userId) {
    throw new HttpError(401, "يجب تسجيل الدخول أولًا");
  }
  const body = selectOrgSchema.parse(req.body);

  const user = await prisma.user.findUnique({
    where: { id: req.session.userId },
    include: { memberships: { include: { role: true } } },
  });
  if (!user) throw new HttpError(401, "مستخدم غير صالح");

  let role: RoleCode;

  if (user.isPlatformAdmin) {
    const org = await prisma.organization.findUnique({ where: { id: body.organizationId } });
    if (!org) throw new HttpError(404, "المؤسسة غير موجودة");
    role = "SUPER_ADMIN";
  } else {
    const membership = user.memberships.find((m) => m.organizationId === body.organizationId);
    if (!membership) throw new HttpError(403, "لا تملك صلاحية لهذه المؤسسة");
    role = membership.role.code;
  }

  req.session.organizationId = body.organizationId;
  req.session.role = role;

  const csrfToken = issueCsrfToken(req);
  res.json({
    ok: true,
    csrfToken,
    user: await buildUserPayload(req.session.userId, body.organizationId),
  });
}

export async function postLogout(req: Request, res: Response): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    req.session.destroy((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
  res.clearCookie("cch.sid");
  res.json({ ok: true });
}

export async function getMe(req: Request, res: Response): Promise<void> {
  if (!req.session.userId) {
    res.status(401).json({ error: "غير مصرّح" });
    return;
  }
  if (!req.session.organizationId) {
    res.json({
      authenticated: true,
      needsOrganizationPick: true,
    });
    return;
  }
  const payload = await buildUserPayload(req.session.userId, req.session.organizationId);
  res.json({ authenticated: true, user: payload });
}

async function buildUserPayload(userId: string, organizationId: string) {
  const ctx = await getSessionContext(userId, organizationId);
  const role = await prisma.membership.findUnique({
    where: {
      userId_organizationId: { userId, organizationId },
    },
    include: { role: true },
  });

  const effectiveRole: RoleCode =
    ctx.user.isPlatformAdmin && !role ? "SUPER_ADMIN" : role?.role.code ?? "VIEWER";

  return {
    id: ctx.user.id,
    email: ctx.user.email,
    fullName: ctx.user.fullName,
    locale: ctx.user.locale,
    isPlatformAdmin: ctx.user.isPlatformAdmin,
    organization: ctx.organization,
    role: effectiveRole,
  };
}
