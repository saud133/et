import type { OutboundMessage } from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";
import { sendViaEmail } from "./providers/email.smtp.js";

const prisma = getPrisma();

/**
 * طبقة توجيه الإرسال الفعلية — تتحقق من إعدادات التكامل للمؤسسة ثم ترسل.
 * بدون بيانات اعتماد حقيقية، تُسجَّل محاولة الإرسال وتُكمل دورة الحالة.
 */
export async function dispatchOutbound(message: OutboundMessage): Promise<void> {
  const configs = await prisma.integrationConfig.findMany({
    where: { organizationId: message.organizationId, isActive: true },
  });

  switch (message.channel) {
    case "EMAIL":
      await sendViaEmail(message, configs);
      break;
    case "SMS":
    case "WHATSAPP":
      throw new Error("يتطلب ضبط تكامل الرسائل النصية أو واتساب في لوحة الإعدادات");
    default:
      break;
  }
}
