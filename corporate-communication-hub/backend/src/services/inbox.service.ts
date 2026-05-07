import type { MessageCategory, MessageStatus, Priority } from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";
import { HttpError } from "../utils/HttpError.js";

const prisma = getPrisma();

function classifyFromContent(subject: string, body: string): MessageCategory {
  const text = `${subject}\n${body}`;
  const rules: Array<{ keys: string[]; category: MessageCategory }> = [
    { keys: ["عرض", "مناقصة", "RFQ", "عرض سعر"], category: "COMPANY_OFFER" },
    { keys: ["تعاون", "شراكة", "partnership"], category: "COOPERATION_REQUEST" },
    { keys: ["شكوى", "اعتراض", "complaint"], category: "COMPLAINT" },
    { keys: ["إعلام", "مؤتمر صحفي", "بيان صحفي"], category: "MEDIA_REQUEST" },
    { keys: ["دعوة", "حفل", "مناسبة"], category: "EVENT_INVITATION" },
  ];
  for (const r of rules) {
    if (r.keys.some((k) => text.includes(k))) return r.category;
  }
  if (text.includes("@") || text.includes("هاتف")) {
    return "CUSTOMER_MESSAGE";
  }
  return "OTHER";
}

export async function listMessages(
  organizationId: string,
  params: {
    search?: string;
    status?: MessageStatus;
    category?: MessageCategory;
    archived?: boolean;
    skip?: number;
    take?: number;
  },
) {
  const where = {
    organizationId,
    ...(params.archived ? { archivedAt: { not: null } } : { archivedAt: null }),
    ...(params.status ? { status: params.status } : {}),
    ...(params.category ? { category: params.category } : {}),
    ...(params.search
      ? {
          OR: [
            { subject: { contains: params.search, mode: "insensitive" as const } },
            { body: { contains: params.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.message.findMany({
      where,
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      skip: params.skip ?? 0,
      take: Math.min(params.take ?? 25, 100),
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        tags: { include: { tag: true } },
      },
    }),
    prisma.message.count({ where }),
  ]);

  return { items, total };
}

export async function getMessage(organizationId: string, id: string) {
  const msg = await prisma.message.findFirst({
    where: { id, organizationId },
    include: {
      comments: { include: { user: { select: { id: true, fullName: true } } }, orderBy: { createdAt: "asc" } },
      attachments: true,
      assignedTo: { select: { id: true, fullName: true } },
      tags: { include: { tag: true } },
    },
  });
  if (!msg) throw new HttpError(404, "الرسالة غير موجودة");
  return msg;
}

export async function createMessage(
  organizationId: string,
  input: {
    subject: string;
    body: string;
    senderName?: string;
    senderEmail?: string;
    senderPhone?: string;
    category?: MessageCategory;
    priority?: Priority;
    autoClassify?: boolean;
  },
) {
  const category =
    input.category ??
    (input.autoClassify === false ? "OTHER" : classifyFromContent(input.subject, input.body));

  return prisma.message.create({
    data: {
      organizationId,
      subject: input.subject,
      body: input.body,
      senderName: input.senderName,
      senderEmail: input.senderEmail,
      senderPhone: input.senderPhone,
      category,
      priority: input.priority ?? "NORMAL",
      classifiedLabel: category,
    },
  });
}

export async function updateMessage(
  organizationId: string,
  id: string,
  input: Partial<{
    status: MessageStatus;
    priority: Priority;
    assignedToUserId: string | null;
    subject: string;
    body: string;
  }>,
) {
  const existing = await prisma.message.findFirst({ where: { id, organizationId } });
  if (!existing) throw new HttpError(404, "الرسالة غير موجودة");
  return prisma.message.update({
    where: { id },
    data: input,
  });
}

export async function archiveMessage(organizationId: string, id: string, archived: boolean) {
  const existing = await prisma.message.findFirst({ where: { id, organizationId } });
  if (!existing) throw new HttpError(404, "الرسالة غير موجودة");
  return prisma.message.update({
    where: { id },
    data: {
      archivedAt: archived ? new Date() : null,
      status: archived ? "ARCHIVED" : existing.status === "ARCHIVED" ? "IN_PROGRESS" : existing.status,
    },
  });
}

export async function addComment(organizationId: string, messageId: string, userId: string, body: string) {
  await getMessage(organizationId, messageId);
  return prisma.messageComment.create({
    data: { messageId, userId, body },
    include: { user: { select: { id: true, fullName: true } } },
  });
}

export async function attachFile(
  organizationId: string,
  messageId: string,
  meta: { fileName: string; mimeType: string; sizeBytes: number; storagePath: string },
) {
  await getMessage(organizationId, messageId);
  return prisma.messageAttachment.create({
    data: {
      messageId,
      fileName: meta.fileName,
      mimeType: meta.mimeType,
      sizeBytes: meta.sizeBytes,
      storagePath: meta.storagePath,
    },
  });
}
