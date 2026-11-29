import express, { type Request } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { loadUser } from "./middleware/auth.js";
import { apiLimiter, originCheck } from "./middleware/security.js";
import { errorHandler } from "./middleware/error.js";
import { authRouter } from "./modules/auth/routes.js";
import { coursesRouter } from "./modules/courses/routes.js";
import { practiceRouter } from "./modules/practice/routes.js";
import { aiRouter } from "./modules/ai/routes.js";
import { studioRouter, sitesRouter } from "./modules/studio/routes.js";
import { olympiadRouter } from "./modules/olympiad/routes.js";
import { certificatesRouter } from "./modules/certificates/routes.js";
import { subscriptionsRouter, paymentsRouter } from "./modules/payments/routes.js";
import { meRouter, publicRouter } from "./modules/me/routes.js";
import { teacherRouter } from "./modules/teacher/routes.js";
import { adminRouter } from "./modules/admin/routes.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use("/sites", sitesRouter); // published student sites carry their own sandbox CSP
  app.use(helmet());
  app.use(cors({ origin: config.PUBLIC_WEB_URL, credentials: true }));
  app.use(express.json({ limit: "1mb", verify: (req, _res, buf) => { (req as Request & { rawBody?: Buffer }).rawBody = buf; } }));
  app.use(cookieParser());
  app.use("/api", apiLimiter, originCheck, loadUser);

  app.get("/api/health", (_req, res) => res.json({ ok: true, name: "PROGRAMMING ACADEMY 2.4 INTERNATIONAL" }));
  app.use("/api/auth", authRouter);
  app.use("/api", coursesRouter);
  app.use("/api/practice", practiceRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/studio", studioRouter);
  app.use("/api/olympiads", olympiadRouter);
  app.use("/api/certificates", certificatesRouter);
  app.use("/api/subscriptions", subscriptionsRouter);
  app.use("/api/payments", paymentsRouter);
  app.use("/api/me", meRouter);
  app.use("/api/public", publicRouter);
  app.use("/api/teacher", teacherRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api", (_req, res) => res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } }));
  app.use(errorHandler);
  return app;
}
