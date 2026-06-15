import { PrismaClient, RoleCode } from "@prisma/client";
import { hashPassword } from "../src/utils/password.js";
import { allPermissionKeys } from "../src/constants/permissions.js";

const prisma = new PrismaClient();

async function main() {
  const permissionKeys = allPermissionKeys().filter((k) => k !== "*");
  const permissions = await prisma.$transaction(
    permissionKeys.map((key) =>
      prisma.permission.upsert({
        where: { key },
        update: {},
        create: { key },
      }),
    ),
  );

  const roles = await prisma.$transaction([
    prisma.role.upsert({
      where: { code: RoleCode.SUPER_ADMIN },
      update: {},
      create: {
        code: RoleCode.SUPER_ADMIN,
        nameAr: "مدير المنصة",
        description: "صلاحيات كاملة على جميع المؤسسات",
      },
    }),
    prisma.role.upsert({
      where: { code: RoleCode.ORG_ADMIN },
      update: {},
      create: {
        code: RoleCode.ORG_ADMIN,
        nameAr: "مسؤول المؤسسة",
        description: "إدارة كاملة داخل المؤسسة",
      },
    }),
    prisma.role.upsert({
      where: { code: RoleCode.MANAGER },
      update: {},
      create: {
        code: RoleCode.MANAGER,
        nameAr: "مدير قسم",
        description: "إدارة الفريق والمراسلات",
      },
    }),
    prisma.role.upsert({
      where: { code: RoleCode.EMPLOYEE },
      update: {},
      create: {
        code: RoleCode.EMPLOYEE,
        nameAr: "موظف",
        description: "تنفيذ المهام اليومية",
      },
    }),
    prisma.role.upsert({
      where: { code: RoleCode.VIEWER },
      update: {},
      create: {
        code: RoleCode.VIEWER,
        nameAr: "مشاهد",
        description: "قراءة فقط",
      },
    }),
  ]);

  const [superRole, orgAdminRole, managerRole, employeeRole, viewerRole] = roles;

  await prisma.rolePermission.deleteMany({});
  const orgAdminPermissions = permissions.filter((p) => !p.key.startsWith("platform."));
  await prisma.$transaction(
    orgAdminPermissions.map((p) =>
      prisma.rolePermission.create({
        data: {
          roleId: orgAdminRole.id,
          permissionId: p.id,
        },
      }),
    ),
  );

  const managerKeys = new Set(
    permissionKeys.filter(
      (k) =>
        !k.startsWith("platform.") &&
        !k.startsWith("admin.users") &&
        k !== "admin.integrations",
    ),
  );
  await prisma.$transaction(
    permissions
      .filter((p) => managerKeys.has(p.key))
      .map((p) =>
        prisma.rolePermission.create({
          data: { roleId: managerRole.id, permissionId: p.id },
        }),
      ),
  );

  const employeeKeys = new Set(
    permissionKeys.filter((k) =>
      [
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
      ].includes(k),
    ),
  );
  await prisma.$transaction(
    permissions
      .filter((p) => employeeKeys.has(p.key))
      .map((p) =>
        prisma.rolePermission.create({
          data: { roleId: employeeRole.id, permissionId: p.id },
        }),
      ),
  );

  const viewerKeys = new Set(
    permissionKeys.filter((k) =>
      ["dashboard.view", "inbox.view", "outbox.view", "campaigns.view", "reports.view", "archive.view"].includes(k),
    ),
  );
  await prisma.$transaction(
    permissions
      .filter((p) => viewerKeys.has(p.key))
      .map((p) =>
        prisma.rolePermission.create({
          data: { roleId: viewerRole.id, permissionId: p.id },
        }),
      ),
  );

  await prisma.rolePermission.create({
    data: {
      roleId: superRole.id,
      permissionId: permissions.find((p) => p.key === "platform.organizations")!.id,
    },
  });

  const orgA = await prisma.organization.upsert({
    where: { slug: "al-afaq" },
    update: {},
    create: {
      name: "شركة الأفق للاتصال",
      slug: "al-afaq",
    },
  });

  const orgB = await prisma.organization.upsert({
    where: { slug: "al-nokhba" },
    update: {},
    create: {
      name: "مؤسسة النخبة",
      slug: "al-nokhba",
    },
  });

  const demoPassword = await hashPassword("Password123!");

  const superUser = await prisma.user.upsert({
    where: { email: "super@cch.local" },
    update: { passwordHash: demoPassword, isActive: true },
    create: {
      email: "super@cch.local",
      passwordHash: demoPassword,
      fullName: "مدير المنصة",
      isPlatformAdmin: true,
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@al-afaq.local" },
    update: { passwordHash: demoPassword, isActive: true },
    create: {
      email: "admin@al-afaq.local",
      passwordHash: demoPassword,
      fullName: "أحمد المنصوري",
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: "manager@al-afaq.local" },
    update: { passwordHash: demoPassword, isActive: true },
    create: {
      email: "manager@al-afaq.local",
      passwordHash: demoPassword,
      fullName: "سارة القحطاني",
    },
  });

  await prisma.membership.upsert({
    where: {
      userId_organizationId: { userId: adminUser.id, organizationId: orgA.id },
    },
    update: {},
    create: {
      userId: adminUser.id,
      organizationId: orgA.id,
      roleId: orgAdminRole.id,
    },
  });

  await prisma.membership.upsert({
    where: {
      userId_organizationId: { userId: managerUser.id, organizationId: orgA.id },
    },
    update: {},
    create: {
      userId: managerUser.id,
      organizationId: orgA.id,
      roleId: managerRole.id,
    },
  });

  await prisma.message.createMany({
    data: [
      {
        organizationId: orgA.id,
        category: "COMPANY_OFFER",
        status: "NEW",
        priority: "HIGH",
        subject: "عرض توريد خدمات علاقات عامة",
        body: "تحية طيبة، نرفق لكم عرضًا شاملاً للشراكة في إدارة الفعاليات والإعلام.",
        senderName: "شركة التميز",
        classifiedLabel: "COMPANY_OFFER",
      },
      {
        organizationId: orgA.id,
        category: "COMPLAINT",
        status: "IN_PROGRESS",
        priority: "URGENT",
        subject: "شكوى بخصوص تأخر الرد",
        body: "نود متابعة شكوى متعلقة بتأخر الرد على طلب سابق برقم 4421.",
        senderName: "عميل — قسم المبيعات",
        classifiedLabel: "COMPLAINT",
      },
      {
        organizationId: orgB.id,
        category: "EVENT_INVITATION",
        status: "NEW",
        priority: "NORMAL",
        subject: "دعوة لحضور ملتقى الشركاء",
        body: "يتشرف فريقنا بدعوتكم لحضور ملتقى الشركاء السنوي.",
        classifiedLabel: "EVENT_INVITATION",
      },
    ],
  });

  await prisma.campaign.create({
    data: {
      organizationId: orgA.id,
      name: "حملة رمضان — التواصل الداخلي",
      description: "رسائل تهنئة ومحتوى للموظفين طوال الشهر الفضيل.",
      eventKind: "رمضان",
      status: "ACTIVE",
      startDate: new Date(),
      endDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 25),
      targetAudience: { departments: ["العلاقات العامة", "الموارد البشرية"] },
      messageDraft: "نهنئكم بحلول شهر رمضان المبارك...",
      performanceStats: { opens: 120, clicks: 34 },
    },
  });

  await prisma.template.create({
    data: {
      organizationId: orgA.id,
      name: "قالب بريد ترحيبي",
      channel: "EMAIL",
      subject: "مرحبًا بكم في {{org_name}}",
      body: "تحية طيبة {{name}}،\n\nيسعدنا تواصلك معنا وسنعود إليك خلال يوم عمل.",
      variables: ["org_name", "name"],
    },
  });

  await prisma.notification.create({
    data: {
      organizationId: orgA.id,
      userId: adminUser.id,
      title: "رسائل جديدة في الوارد",
      body: "لديك رسائل تحتاج مراجعة اليوم.",
    },
  });

  console.log("تم تنفيذ البذور بنجاح.");
  console.log("حسابات تجريبية:");
  console.log("- سوبر أدمن:", superUser.email, "/ Password123!");
  console.log("- مسؤول مؤسسة:", adminUser.email, "/ Password123!");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
