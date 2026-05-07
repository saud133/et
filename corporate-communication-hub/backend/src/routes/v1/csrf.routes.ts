import { Router } from "express";
import { issueCsrfToken } from "../../middleware/csrfMiddleware.js";

export const csrfRouter = Router();

csrfRouter.get("/", (_req, res) => {
  const token = issueCsrfToken(_req);
  res.json({ csrfToken: token });
});
