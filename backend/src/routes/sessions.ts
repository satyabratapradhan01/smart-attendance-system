import { Router } from "express";
import {
  closeSession,
  exportTeacherReport,
  getActiveSessions,
  getSessionDetails,
  getSessionHistory,
  getTeacherSubjects,
  overrideSchema,
  overrideSessionStudent,
  startSession,
  startSessionSchema,
  streamSession,
} from "../controllers/session.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/rbac.middleware.js";
import { validateBody } from "../utils/validate.js";

const router = Router();

router.get(
  "/teacher/subjects",
  authenticate,
  requireRole("TEACHER", "ADMIN"),
  getTeacherSubjects,
);

router.get(
  "/sessions/active",
  authenticate,
  requireRole("TEACHER", "ADMIN"),
  getActiveSessions,
);

router.get(
  "/sessions/history",
  authenticate,
  requireRole("TEACHER", "ADMIN"),
  getSessionHistory,
);

router.post(
  "/sessions/start",
  authenticate,
  requireRole("TEACHER"),
  validateBody(startSessionSchema),
  startSession,
);

router.post(
  "/sessions",
  authenticate,
  requireRole("TEACHER"),
  validateBody(startSessionSchema),
  startSession,
);

router.get(
  "/sessions/:id",
  authenticate,
  requireRole("TEACHER", "ADMIN"),
  getSessionDetails,
);

router.get(
  "/sessions/:id/stream",
  authenticate,
  requireRole("TEACHER"),
  streamSession,
);

router.post(
  "/sessions/:id/close",
  authenticate,
  requireRole("TEACHER"),
  closeSession,
);

router.post(
  "/sessions/:id/override",
  authenticate,
  requireRole("TEACHER", "ADMIN"),
  validateBody(overrideSchema),
  overrideSessionStudent,
);

router.get(
  "/teacher/reports/export",
  authenticate,
  requireRole("TEACHER", "ADMIN"),
  exportTeacherReport,
);

export default router;
