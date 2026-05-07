import { Router } from "express";
import { csrfRouter } from "./csrf.routes.js";
import { authRouter } from "./auth.routes.js";
import { dashboardRouter } from "./dashboard.routes.js";
import { inboxRouter } from "./inbox.routes.js";
import { outboxRouter } from "./outbox.routes.js";
import { campaignsRouter } from "./campaigns.routes.js";
import { reportsRouter } from "./reports.routes.js";
import { brochuresRouter } from "./brochures.routes.js";
import { aiRouter } from "./ai.routes.js";
import { notificationsRouter } from "./notifications.routes.js";
import { archiveRouter } from "./archive.routes.js";

export const apiV1Router = Router();

apiV1Router.use("/csrf", csrfRouter);
apiV1Router.use("/auth", authRouter);
apiV1Router.use("/dashboard", dashboardRouter);
apiV1Router.use("/inbox", inboxRouter);
apiV1Router.use("/outbox", outboxRouter);
apiV1Router.use("/campaigns", campaignsRouter);
apiV1Router.use("/reports", reportsRouter);
apiV1Router.use("/brochures", brochuresRouter);
apiV1Router.use("/ai", aiRouter);
apiV1Router.use("/notifications", notificationsRouter);
apiV1Router.use("/archive", archiveRouter);
