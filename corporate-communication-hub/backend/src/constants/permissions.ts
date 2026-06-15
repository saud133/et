/** مفاتيح الصلاحيات للموارد والإجراءات */
export const PERMISSIONS = {
  dashboard: { view: "dashboard.view" },
  inbox: {
    view: "inbox.view",
    manage: "inbox.manage",
    assign: "inbox.assign",
    archive: "inbox.archive",
    comment: "inbox.comment",
  },
  outbox: {
    view: "outbox.view",
    send: "outbox.send",
    schedule: "outbox.schedule",
    templates: "outbox.templates",
  },
  campaigns: {
    view: "campaigns.view",
    manage: "campaigns.manage",
  },
  brochures: {
    view: "brochures.view",
    manage: "brochures.manage",
  },
  reports: {
    view: "reports.view",
    generate: "reports.generate",
    export: "reports.export",
  },
  archive: {
    view: "archive.view",
    search: "archive.search",
  },
  ai: {
    use: "ai.use",
  },
  employeeOffers: {
    view: "employeeOffers.view",
    manage: "employeeOffers.manage",
  },
  admin: {
    orgSettings: "admin.org.settings",
    users: "admin.users",
    integrations: "admin.integrations",
  },
  platform: {
    organizations: "platform.organizations",
  },
} as const;

export type PermissionKey = string;

export function allPermissionKeys(): string[] {
  const keys: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === "string") {
      keys.push(node);
      return;
    }
    if (node && typeof node === "object") {
      for (const v of Object.values(node)) walk(v);
    }
  };
  walk(PERMISSIONS);
  return keys;
}
