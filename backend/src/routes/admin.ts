import express, { Router } from "express";
import multer from "multer";
import {
  bulkImportStudents,
  createClass,
  createClassSchema,
  createDepartment,
  createDepartmentSchema,
  createSubject,
  createSubjectSchema,
  createUser,
  createUserSchema,
  deleteClass,
  deleteDepartment,
  deleteSubject,
  deleteUser,
  enrollStudentInSubject,
  enrollStudentSchema,
  exportBranchReport,
  getAcademics,
  getAnalytics,
  getOverview,
  listClasses,
  listDepartments,
  listSubjectEnrollments,
  listSubjects,
  listUsers,
  resetStudentDevice,
  sendLowAttendanceAlerts,
  unenrollStudentFromSubject,
  updateClass,
  updateClassSchema,
  updateDepartment,
  updateDepartmentSchema,
  updateSubject,
  updateSubjectSchema,
  updateUser,
  updateUserSchema,
} from "../controllers/admin.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/rbac.middleware.js";
import { validateBody } from "../utils/validate.js";

const router = Router();
router.use(authenticate, requireRole("ADMIN"));

const uploadXlsx = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const isXlsxMime =
      file.mimetype ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
      file.mimetype === "application/octet-stream";
    const isXlsxName = file.originalname.toLowerCase().endsWith(".xlsx");
    if (isXlsxMime || isXlsxName) {
      cb(null, true);
      return;
    }
    cb(new Error("Only .xlsx files are supported"));
  },
});

const rawXlsxParser = express.raw({
  type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  limit: "5mb",
});

function parseBulkStudentUpload(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  if (
    req.is("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  ) {
    rawXlsxParser(req, res, next);
    return;
  }
  uploadXlsx.single("file")(req, res, (err: unknown) => {
    if (err) {
      res.status(400).json({
        success: false,
        code: "INVALID_UPLOAD",
        error: err instanceof Error ? err.message : "File upload failed",
      });
      return;
    }
    next();
  });
}

// Overview & Analytics
router.get("/analytics", getAnalytics);
router.get("/overview", getOverview);

// Departments CRUD
router.get("/departments", listDepartments);
router.post(
  "/departments",
  validateBody(createDepartmentSchema),
  createDepartment,
);
router.patch(
  "/departments/:id",
  validateBody(updateDepartmentSchema),
  updateDepartment,
);
router.delete("/departments/:id", deleteDepartment);

// Classes CRUD
router.get("/classes", listClasses);
router.post("/classes", validateBody(createClassSchema), createClass);
router.patch("/classes/:id", validateBody(updateClassSchema), updateClass);
router.delete("/classes/:id", deleteClass);

// Subjects CRUD
router.get("/subjects", listSubjects);
router.post("/subjects", validateBody(createSubjectSchema), createSubject);
router.patch("/subjects/:id", validateBody(updateSubjectSchema), updateSubject);
router.delete("/subjects/:id", deleteSubject);
router.get("/subjects/:id/enrollments", listSubjectEnrollments);
router.post(
  "/subjects/:id/enrollments",
  validateBody(enrollStudentSchema),
  enrollStudentInSubject,
);
router.delete("/subjects/:id/enrollments/:studentId", unenrollStudentFromSubject);

// Users CRUD & Device Reset
router.get("/users", listUsers);
router.post("/users", validateBody(createUserSchema), createUser);
router.patch("/users/:id", validateBody(updateUserSchema), updateUser);
router.delete("/users/:id", deleteUser);
router.patch("/users/:id/reset-device", resetStudentDevice);
router.patch("/students/:id/reset-device", resetStudentDevice);

// Bulk Student Import (.xlsx)
router.post("/students/bulk-import", parseBulkStudentUpload, bulkImportStudents);

// Academics, Alerts & Excel Export
router.get("/academics", getAcademics);
router.post("/alerts/low-attendance", sendLowAttendanceAlerts);
router.get("/reports/export", exportBranchReport);

export default router;
