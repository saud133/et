import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { getEnv } from "../config/env.js";

const allowedMime = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function createUploadMiddleware(subFolder: string) {
  const env = getEnv();
  const baseDir = path.resolve(env.UPLOAD_DIR, subFolder);
  fs.mkdirSync(baseDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, baseDir),
    filename: (_req, file, cb) => {
      const safe = `${Date.now()}-${file.originalname.replace(/[^\w.\u0600-\u06FF-]/g, "_")}`;
      cb(null, safe);
    },
  });

  const maxBytes = env.MAX_UPLOAD_MB * 1024 * 1024;

  return multer({
    storage,
    limits: { fileSize: maxBytes, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!allowedMime.has(file.mimetype)) {
        cb(new Error("نوع الملف غير مسموح"));
        return;
      }
      cb(null, true);
    },
  });
}
