import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import ExcelJS from "exceljs";
import app from "../src/app.js";
import {
  AUTH_COOKIE_NAME,
  createAuthMiddleware,
  signAuthToken,
} from "../src/middleware/auth.middleware.js";
import { requireRole } from "../src/middleware/rbac.middleware.js";
import { computeBranchAnalytics } from "../src/services/adminAnalyticsService.js";
import { parseStudentsWorkbook } from "../src/services/bulkImportService.js";

test("parseStudentsWorkbook parses valid .xlsx rows and reports invalid rows cleanly", async () => {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Students");
  sheet.addRow(["Full Name", "Email", "Roll Number", "Class", "Subjects"]);
  sheet.addRow(["Aarav Sharma", "AARAV@MAIN.EDU", "CS26001", "CS-3A", "CS301, CS302"]);
  sheet.addRow(["Bad Row", "not-an-email", "CS26002", "CS-3A", ""]);
  sheet.addRow(["Maya Patel", "maya@main.edu", "CS26003", "CS-3B", ""]);

  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  const { rows, parseErrors } = await parseStudentsWorkbook(buf);

  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.email, "aarav@main.edu");
  assert.deepEqual(rows[0]?.subjectCodes, ["CS301", "CS302"]);
  assert.equal(rows[1]?.className, "CS-3B");

  assert.equal(parseErrors.length, 1);
  assert.equal(parseErrors[0]?.rowNumber, 3);
  assert.equal(parseErrors[0]?.email, "not-an-email");
});

test("parseStudentsWorkbook rejects workbooks missing required headers", async () => {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Students");
  sheet.addRow(["Roll Number", "Class"]);
  sheet.addRow(["CS26001", "CS-3A"]);

  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  await assert.rejects(() => parseStudentsWorkbook(buf), /fullName/i);
});

test("computeBranchAnalytics returns branch-wide %, totalClasses, and sorted <75% students", () => {
  const empty = computeBranchAnalytics({
    students: [],
    enrollments: [],
    subjects: [],
    sessions: [],
    records: [],
    totalClassGroups: 4,
  });
  assert.equal(empty.branchAttendancePercentage, 100);
  assert.equal(empty.totalClasses, 0);
  assert.equal(empty.totalClassGroups, 4);
  assert.deepEqual(empty.studentsBelow75, []);

  const analytics = computeBranchAnalytics({
    students: [
      { id: "s1", fullName: "Aarav", email: "s1@main.edu", rollNumber: "R1", className: "CS-3A" },
      { id: "s2", fullName: "Maya", email: "s2@main.edu", rollNumber: "R2", className: "CS-3A" },
      { id: "s3", fullName: "Liam", email: "s3@main.edu", rollNumber: "R3", className: "CS-3A" },
    ],
    enrollments: [
      { studentId: "s1", subjectId: "sub1" },
      { studentId: "s2", subjectId: "sub1" },
      { studentId: "s3", subjectId: "sub1" },
    ],
    subjects: [{ id: "sub1", code: "CS301", name: "Distributed Systems" }],
    sessions: [
      { id: "ses1", subjectId: "sub1", status: "CLOSED" },
      { id: "ses2", subjectId: "sub1", status: "CLOSED" },
      { id: "ses3", subjectId: "sub1", status: "CLOSED" },
      { id: "ses4", subjectId: "sub1", status: "CLOSED" },
      { id: "ses_live", subjectId: "sub1", status: "ACTIVE" },
    ],
    records: [
      // s1: 1/4 = 25%
      { sessionId: "ses1", studentId: "s1", status: "PRESENT" },
      { sessionId: "ses2", studentId: "s1", status: "ABSENT" },
      { sessionId: "ses3", studentId: "s1", status: "ABSENT" },
      { sessionId: "ses4", studentId: "s1", status: "ABSENT" },
      // s2: 2/4 = 50% (1 PRESENT + 1 LATE)
      { sessionId: "ses1", studentId: "s2", status: "PRESENT" },
      { sessionId: "ses2", studentId: "s2", status: "LATE" },
      { sessionId: "ses3", studentId: "s2", status: "ABSENT" },
      { sessionId: "ses4", studentId: "s2", status: "ABSENT" },
      // s3: 4/4 = 100%
      { sessionId: "ses1", studentId: "s3", status: "PRESENT" },
      { sessionId: "ses2", studentId: "s3", status: "PRESENT" },
      { sessionId: "ses3", studentId: "s3", status: "PRESENT" },
      { sessionId: "ses4", studentId: "s3", status: "PRESENT" },
    ],
    totalClassGroups: 4,
  });

  // 7 attended out of 12 total student-session pairs = 58%
  assert.equal(analytics.branchAttendancePercentage, 58);
  assert.equal(analytics.totalClasses, 4);
  assert.equal(analytics.activeSessionsCount, 1);
  assert.equal(analytics.belowThresholdCount, 2);
  assert.equal(analytics.studentsBelow75[0]?.id, "s1");
  assert.equal(analytics.studentsBelow75[0]?.attendancePercentage, 25);
  assert.equal(analytics.studentsBelow75[1]?.id, "s2");
  assert.equal(analytics.studentsBelow75[1]?.attendancePercentage, 50);
  assert.equal(analytics.studentsBelow75[0]?.belowThresholdSubjects[0]?.code, "CS301");
});

test("Admin endpoints require authenticated ADMIN role (401 unauthenticated, 403 non-admin)", async () => {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

  try {
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const endpoints: Array<{ method: string; path: string }> = [
      { method: "GET", path: "/api/v1/admin/departments" },
      { method: "POST", path: "/api/v1/admin/departments" },
      { method: "GET", path: "/api/v1/admin/classes" },
      { method: "GET", path: "/api/v1/admin/subjects" },
      { method: "GET", path: "/api/v1/admin/users" },
      { method: "PATCH", path: "/api/v1/admin/users/stu_1/reset-device" },
      { method: "POST", path: "/api/v1/admin/students/bulk-import" },
      { method: "GET", path: "/api/v1/admin/analytics" },
    ];

    for (const ep of endpoints) {
      const res = await fetch(`${baseUrl}${ep.path}`, { method: ep.method });
      assert.equal(res.status, 401, `${ep.method} ${ep.path} should return 401`);
    }

    // Verify RBAC middleware blocks TEACHER from ADMIN routes
    const teacherToken = signAuthToken({
      sub: "tch_1",
      branchId: "branch_main",
      role: "TEACHER",
    });

    const authMw = createAuthMiddleware({
      async findActiveUser(userId, branchId) {
        if (userId === "tch_1" && branchId === "branch_main") {
          return {
            id: "tch_1",
            branchId: "branch_main",
            email: "teacher1@main.edu",
            fullName: "Prof. Marcus",
            role: "TEACHER",
            rollNumber: null,
            employeeId: "TCH-101",
            departmentId: "dept_cse",
            classId: null,
            boundDeviceId: null,
            isVerified: true,
            branch: { id: "branch_main", name: "Main Branch", code: "MAIN" },
          };
        }
        return null;
      },
    });

    const req = {
      cookies: { [AUTH_COOKIE_NAME]: teacherToken },
    } as unknown as Parameters<typeof authMw>[0];

    let statusCode = 200;
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    } as unknown as Parameters<typeof authMw>[1];

    await authMw(req, res, () => undefined);
    let adminAllowed = false;
    requireRole("ADMIN")(req, res, () => {
      adminAllowed = true;
    });

    assert.equal(adminAllowed, false);
    assert.equal(statusCode, 403);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
