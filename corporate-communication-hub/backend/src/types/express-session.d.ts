import type { RoleCode } from "@prisma/client";

declare module "express-session" {
  interface SessionData {
    userId?: string;
    organizationId?: string;
    role?: RoleCode;
    csrfSecret?: string;
  }
}
