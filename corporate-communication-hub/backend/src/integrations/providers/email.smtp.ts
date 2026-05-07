import type { IntegrationConfig, OutboundMessage } from "@prisma/client";
import nodemailer from "nodemailer";

function parseSmtpPayload(payload: string): Record<string, string> | null {
  try {
    const parsed = JSON.parse(payload) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as Record<string, string>;
  } catch {
    return null;
  }
}

export async function sendViaEmail(
  message: OutboundMessage,
  configs: IntegrationConfig[],
): Promise<void> {
  const gmail = configs.find((c) => c.provider === "GMAIL_SMTP");
  const m365 = configs.find((c) => c.provider === "MICROSOFT_365");
  const cfg = gmail ?? m365;
  if (!cfg) {
    throw new Error("لم يتم تهيئة بريد Gmail أو Microsoft 365 لهذه المؤسسة");
  }

  const smtp = parseSmtpPayload(cfg.encryptedPayload);
  if (!smtp?.host || !smtp?.user || !smtp?.pass) {
    throw new Error("بيانات SMTP غير مكتملة");
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port ? Number(smtp.port) : 587,
    secure: smtp.secure === "true",
    auth: { user: smtp.user, pass: smtp.pass },
  });

  const recipients = Array.isArray(message.recipients)
    ? (message.recipients as unknown[])
        .map((r) => {
          if (typeof r === "string") return r;
          if (r && typeof r === "object" && "email" in r && typeof (r as { email?: unknown }).email === "string") {
            return (r as { email: string }).email;
          }
          return null;
        })
        .filter((x): x is string => Boolean(x))
    : [];

  if (recipients.length === 0) {
    throw new Error("لا يوجد مستلمون بريد صالحون");
  }

  await transporter.sendMail({
    from: smtp.from ?? smtp.user,
    to: recipients.join(", "),
    subject: message.subject ?? "(بدون عنوان)",
    text: message.body,
  });
}
