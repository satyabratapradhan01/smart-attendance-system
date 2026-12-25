import { Router } from "express";
import {
  getMyHistory,
  getMySummary,
  getStudentDashboard,
  markAttendanceSchema,
  markStudentAttendance,
  overrideAttendanceRecord,
  overrideRecordSchema,
} from "../controllers/attendance.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/rbac.middleware.js";
import { validateBody } from "../utils/validate.js";

const router = Router();

router.post(
  "/attendance/mark",
  authenticate,
  requireRole("STUDENT"),
  validateBody(markAttendanceSchema),
  markStudentAttendance,
);

router.patch(
  "/attendance/:recordId/override",
  authenticate,
  requireRole("TEACHER", "ADMIN"),
  validateBody(overrideRecordSchema),
  overrideAttendanceRecord,
);

router.get(
  "/attendance/my-summary",
  authenticate,
  requireRole("STUDENT"),
  getMySummary,
);

router.get(
  "/attendance/my-history",
  authenticate,
  requireRole("STUDENT"),
  getMyHistory,
);

router.get(
  "/student/dashboard",
  authenticate,
  requireRole("STUDENT"),
  getStudentDashboard,
);

export default router;
