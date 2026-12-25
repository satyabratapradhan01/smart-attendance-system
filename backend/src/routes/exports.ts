import { Router } from "express";
import {
  exportDailyReport,
  exportMonthlyReport,
} from "../controllers/export.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/rbac.middleware.js";

const router = Router();

router.use(authenticate, requireRole("TEACHER", "ADMIN"));

router.get("/daily/:sessionId", exportDailyReport);
router.get("/monthly/:subjectId", exportMonthlyReport);

export default router;
