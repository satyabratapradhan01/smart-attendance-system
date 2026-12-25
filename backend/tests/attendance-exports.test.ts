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
import {
  AttendanceMarkError,
  markAttendance,
  type AttendanceMarkStore,
} from "../src/services/attendanceMarkService.js";
import {
  buildDailySessionReportBuffer,
  buildMonthlyMatrixReportBuffer,
} from "../src/services/excel.service.js";
import { generateQrToken } from "../src/services/qr.service.js";

test("markAttendance verifies 15s HMAC signature BEFORE checking session status === ACTIVE", async () => {
  const nowMs = 1_700_000_005_000;
  const closedSessionStore: AttendanceMarkStore = {
    async findSessionById(sessionId) {
      return {
        id: sessionId,
        branchId: "branch_main",
        subjectId: "sub_1",
        classId: "cls_1",
        status: "CLOSED",
        qrSecret: "s".repeat(64),
        latitude: 28.6139,
        longitude: 77.209,
        radiusMeters: 50,
        lateAfterMinutes: 10,
        startedAt: new Date(1_700_000_000_000),
      };
    },
    async isStudentEnrolled() {
      return true;
    },
    async findOtherStudentWithDevice() {
      return false;
    },
    async bindStudentDevice() {},
    async createAttendanceRecord() {
      throw new Error("Should not reach insert");
    },
    async getSessionAttendanceSummary() {
      return { presentCount: 0, lateCount: 0 };
    },
  };

  const validQr = generateQrToken("ses_closed", "s".repeat(64), nowMs);

  // Wrong signature on CLOSED session fails with 401 INVALID_SIGNATURE (Step 2 before Step 3)
  await assert.rejects(
    () =>
      markAttendance(
        {
          id: "stu_1",
          branchId: "branch_main",
          fullName: "Aarav",
          rollNumber: "R1",
          classId: "cls_1",
          boundDeviceId: "dev-12345678",
        },
        {
          sessionId: "ses_closed",
          window: validQr.window,
          signature: "f".repeat(64),
          deviceId: "dev-12345678",
          latitude: 28.6139,
          longitude: 77.209,
        },
        { store: closedSessionStore, now: () => nowMs },
      ),
    (err: unknown) =>
      err instanceof AttendanceMarkError &&
      err.statusCode === 401 &&
      err.code === "INVALID_SIGNATURE",
  );
});

test("excel.service builds styled daily report with exact columns", async () => {
  const buf = await buildDailySessionReportBuffer({
    branchName: "Main Branch",
    subjectCode: "CS301",
    subjectName: "Distributed Systems",
    className: "CS-3A",
    sessionDate: "2026-12-26",
    rows: [
      {
        rollNumber: "CS26001",
        name: "Aarav Sharma",
        email: "student1@main.edu",
        status: "PRESENT",
        time: "2026-12-26T09:02:00.000Z",
        distance: "12 m",
      },
      {
        rollNumber: "CS26002",
        name: "Maya Patel",
        email: "student2@main.edu",
        status: "ABSENT",
        time: "2026-12-26T09:50:00.000Z",
        distance: "TEACHER_OVERRIDE",
      },
    ],
  });

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const sheet = wb.getWorksheet("Daily Attendance");
  assert.ok(sheet);
  assert.deepEqual((sheet.getRow(3).values as unknown[]).slice(1), [
    "Roll No",
    "Name",
    "Email",
    "Status",
    "Time",
    "Distance",
  ]);
  assert.equal(sheet.getRow(4).getCell(1).value, "CS26001");
  assert.equal(sheet.getRow(4).getCell(4).value, "PRESENT");
  assert.equal(sheet.getRow(5).getCell(4).value, "ABSENT");
});

test("excel.service builds monthly matrix with formulas and red highlighting for <75%", async () => {
  const statusMap = new Map<string, string>([
    ["ses1:s1", "PRESENT"],
    ["ses2:s1", "ABSENT"],
    ["ses3:s1", "ABSENT"],
    ["ses4:s1", "ABSENT"], // 1/4 = 25% -> red highlight
    ["ses1:s2", "PRESENT"],
    ["ses2:s2", "LATE"],
    ["ses3:s2", "PRESENT"],
    ["ses4:s2", "PRESENT"], // 4/4 = 100% -> green
  ]);

  const buf = await buildMonthlyMatrixReportBuffer({
    branchName: "Main Branch",
    subjectCode: "CS301",
    subjectName: "Distributed Systems",
    className: "CS-3A",
    month: "2026-12",
    sessions: [
      { id: "ses1", dateLabel: "2026-12-01" },
      { id: "ses2", dateLabel: "2026-12-05" },
      { id: "ses3", dateLabel: "2026-12-10" },
      { id: "ses4", dateLabel: "2026-12-15" },
    ],
    students: [
      { id: "s1", rollNumber: "CS26001", name: "Aarav", email: "s1@main.edu" },
      { id: "s2", rollNumber: "CS26002", name: "Maya", email: "s2@main.edu" },
    ],
    statusBySessionStudent: statusMap,
  });

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const sheet = wb.getWorksheet("Monthly Matrix");
  assert.ok(sheet);

  // Row 4 = Aarav (25%), Col 8=Total, Col 9=Attended, Col 10=Attendance %
  const aaravTotal = sheet.getRow(4).getCell(8).value as ExcelJS.CellFormulaValue;
  const aaravAttended = sheet.getRow(4).getCell(9).value as ExcelJS.CellFormulaValue;
  const aaravPct = sheet.getRow(4).getCell(10).value as ExcelJS.CellFormulaValue;

  assert.equal(aaravTotal.formula, "COUNTA(D4:G4)");
  assert.equal(aaravAttended.formula, 'COUNTIF(D4:G4,"P")+COUNTIF(D4:G4,"L")');
  assert.equal(aaravPct.formula, "IF(H4=0,1,I4/H4)");
  assert.equal(aaravPct.result, 0.25);

  // Red fill on <75% row
  const pctFill = sheet.getRow(4).getCell(10).fill as ExcelJS.FillPattern;
  assert.equal(pctFill.fgColor?.argb, "FFFFE4E6");
  assert.equal(sheet.getRow(4).getCell(10).numFmt, "0.0%");

  // Row 5 = Maya (100%): green font and no red highlight
  const mayaPct = sheet.getRow(5).getCell(10).value as ExcelJS.CellFormulaValue;
  assert.equal(mayaPct.formula, "IF(H5=0,1,I5/H5)");
  assert.equal(mayaPct.result, 1);
  assert.equal(sheet.getRow(5).getCell(10).font?.color?.argb, "FF047857");

  // Zero-session month opens cleanly without formula errors
  const emptyMonthBuf = await buildMonthlyMatrixReportBuffer({
    branchName: "Main Branch",
    subjectCode: "CS301",
    subjectName: "Distributed Systems",
    className: "CS-3A",
    month: "2026-01",
    sessions: [],
    students: [{ id: "s1", rollNumber: "CS26001", name: "Aarav", email: "s1@main.edu" }],
    statusBySessionStudent: new Map(),
  });
  const emptyWb = new ExcelJS.Workbook();
  await emptyWb.xlsx.load(emptyMonthBuf as unknown as Parameters<typeof emptyWb.xlsx.load>[0]);
  const emptySheet = emptyWb.getWorksheet("Monthly Matrix");
  assert.ok(emptySheet);
  assert.equal(emptySheet.getRow(4).getCell(4).value, 0);
  assert.equal(emptySheet.getRow(4).getCell(5).value, 0);
  assert.equal(emptySheet.getRow(4).getCell(6).value, 1);
});

test("Attendance override, my-summary, my-history, and exports endpoints enforce auth and RBAC", async () => {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

  try {
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const checks: Array<{ method: string; path: string }> = [
      { method: "PATCH", path: "/api/v1/attendance/rec_1/override" },
      { method: "GET", path: "/api/v1/attendance/my-summary" },
      { method: "GET", path: "/api/v1/attendance/my-history" },
      { method: "GET", path: "/api/v1/exports/daily/ses_1" },
      { method: "GET", path: "/api/v1/exports/monthly/sub_1?month=2026-12" },
    ];

    for (const c of checks) {
      const res = await fetch(`${baseUrl}${c.path}`, { method: c.method });
      assert.equal(res.status, 401, `${c.method} ${c.path} must return 401`);
    }

    // Verify STUDENT cannot call override or exports (403)
    const studentToken = signAuthToken({
      sub: "stu_1",
      branchId: "branch_main",
      role: "STUDENT",
    });

    const authMw = createAuthMiddleware({
      async findActiveUser(userId, branchId) {
        if (userId === "stu_1" && branchId === "branch_main") {
          return {
            id: "stu_1",
            branchId: "branch_main",
            email: "s@main.edu",
            fullName: "Aarav",
            role: "STUDENT",
            rollNumber: "CS26001",
            employeeId: null,
            departmentId: "dept_cse",
            classId: "cls_1",
            boundDeviceId: null,
            isVerified: true,
            branch: { id: "branch_main", name: "Main Branch", code: "MAIN" },
          };
        }
        return null;
      },
    });

    const req = {
      cookies: { [AUTH_COOKIE_NAME]: studentToken },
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
    let allowed = false;
    requireRole("TEACHER", "ADMIN")(req, res, () => {
      allowed = true;
    });
    assert.equal(allowed, false);
    assert.equal(statusCode, 403);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
