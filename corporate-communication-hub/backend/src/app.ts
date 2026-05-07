import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { getEnv } from "./config/env.js";
import { apiV1Router } from "./routes/v1/index.js";
import { auditMiddleware } from "./middleware/auditMiddleware.js";
import { ensureCsrfSecret } from "./middleware/csrfMiddleware.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { globalLimiter } from "./middleware/rateLimiter.js";
import { createSessionMiddleware } from "./middleware/sessionMiddleware.js";

export function createApp() {
  const env = getEnv();
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: false,
    }),
  );
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    }),
  );
  app.use(globalLimiter);
  app.use(cookieParser());
  app.use(createSessionMiddleware());
  app.use(ensureCsrfSecret);
  app.use(express.json({ limit: "2mb" }));
  app.use(auditMiddleware);

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "corporate-communication-hub-api" });
  });

  app.use("/uploads", express.static(path.resolve(env.UPLOAD_DIR)));

  app.use("/api/v1", apiV1Router);

  app.use(errorHandler);
  return app;
}
