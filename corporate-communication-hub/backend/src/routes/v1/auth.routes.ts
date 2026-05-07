import { Router } from "express";
import {
  getMe,
  postLogin,
  postLogout,
  postSelectOrganization,
} from "../../controllers/auth.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { verifyCsrf } from "../../middleware/csrfMiddleware.js";
import { authLimiter } from "../../middleware/rateLimiter.js";

export const authRouter = Router();

authRouter.post("/login", authLimiter, postLogin);
authRouter.post("/select-organization", authLimiter, verifyCsrf, postSelectOrganization);
authRouter.post("/logout", verifyCsrf, postLogout);
authRouter.get("/me", requireAuth, getMe);
