import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { disconnectPrisma, getPrisma } from "../src/lib/prisma.js";
import { AUTH_COOKIE_NAME, signAuthToken } from "../src/middleware/auth.middleware.js";
import { bulkImportStudentsFromXlsx } from "../src/services/bulkImportService.js";
import { shutdownAllSse } from "../src/services/sse.service.js";

const hasDb = Boolean(env.DATABASE_URL);

test.after(async () => {
  shutdownAllSse();
  await disconnectPrisma();
});

test(
  "PostgreSQL integration: start session, mark attendance, block P2002 duplicate, close session bulk ABSENT, reset device",
  { skip: !hasDb },
  async () => {
    const prisma = getPrisma();
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const mainBranch = await prisma.branch.findUnique({ where: { code: "MAIN" } });
    assert.ok(mainBranch, "Main Branch must be seeded");

    const cseDept = await prisma.department.findUnique({
      where: { branchId_code: { branchId: mainBranch.id, code: "CSE" } },
    });
    assert.ok(cseDept, "CSE Department must be seeded");

    const adminUser = await prisma.user.findFirst({
      where: { branchId: mainBranch.id, role: "ADMIN", isActive: true },
    });
    assert.ok(adminUser, "Admin user must be seeded");

    const passwordHash = await bcrypt.hash("TestPass123!", 10);

    const createdClass = await prisma.classGroup.create({
      data: {
        branchId: mainBranch.id,
        departmentId: cseDept.id,
        name: `ITEST-${suffix}`,
        semester: 5,
        academicYear: "2026-27",
      },
    });

    const createdTeacher = await prisma.user.create({
      data: {
        branchId: mainBranch.id,
        email: `itest_teacher_${suffix}@main.edu`,
        passwordHash,
        fullName: "Integration Teacher",
        role: "TEACHER",
        employeeId: `IT-TCH-${suffix}`,
        departmentId: cseDept.id,
        isVerified: true,
      },
    });

    const createdSubject = await prisma.subject.create({
      data: {
        branchId: mainBranch.id,
        departmentId: cseDept.id,
        classId: createdClass.id,
        teacherId: createdTeacher.id,
        code: `IT${suffix.slice(-6)}`,
        name: "Integration Testing",
        credits: 4,
      },
    });

    const [student1, student2] = await Promise.all([
      prisma.user.create({
        data: {
          branchId: mainBranch.id,
          email: `itest_s1_${suffix}@main.edu`,
          passwordHash,
          fullName: "Integration Student 1",
          role: "STUDENT",
          rollNumber: `IT-S1-${suffix}`,
          departmentId: cseDept.id,
          classId: createdClass.id,
          isVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          branchId: mainBranch.id,
          email: `itest_s2_${suffix}@main.edu`,
          passwordHash,
          fullName: "Integration Student 2",
          role: "STUDENT",
          rollNumber: `IT-S2-${suffix}`,
          departmentId: cseDept.id,
          classId: createdClass.id,
          isVerified: true,
        },
      }),
    ]);

    await prisma.enrollment.createMany({
      data: [
        { branchId: mainBranch.id, studentId: student1.id, subjectId: createdSubject.id },
        { branchId: mainBranch.id, studentId: student2.id, subjectId: createdSubject.id },
      ],
    });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

    try {
      const port = (server.address() as AddressInfo).port;
      const baseUrl = `http://127.0.0.1:${port}/api/v1`;

      const teacherCookie = `${AUTH_COOKIE_NAME}=${signAuthToken({
        sub: createdTeacher.id,
        branchId: mainBranch.id,
        role: "TEACHER",
      })}`;
      const student1Cookie = `${AUTH_COOKIE_NAME}=${signAuthToken({
        sub: student1.id,
        branchId: mainBranch.id,
        role: "STUDENT",
      })}`;
      const adminCookie = `${AUTH_COOKIE_NAME}=${signAuthToken({
        sub: adminUser.id,
        branchId: mainBranch.id,
        role: "ADMIN",
      })}`;

      // 1. Teacher starts live session
      const startRes = await fetch(`${baseUrl}/sessions/start`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: teacherCookie },
        body: JSON.stringify({
          subjectId: createdSubject.id,
          title: "Postgres Integration Session",
          lateAfterMinutes: 10,
        }),
      });
      assert.equal(startRes.status, 201);
      const startBody = (await startRes.json()) as {
        session: { id: string; status: string };
        qr: { qrString: string };
      };
      assert.equal(startBody.session.status, "ACTIVE");
      const sessionId = startBody.session.id;

      // 2. Student 1 marks attendance -> 201 + device bound in PostgreSQL
      const mark1 = await fetch(`${baseUrl}/attendance/mark`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: student1Cookie },
        body: JSON.stringify({
          qrToken: startBody.qr.qrString,
          deviceId: `dev-itest-${suffix}`,
        }),
      });
      assert.equal(mark1.status, 201);
      const mark1Body = (await mark1.json()) as {
        deviceNewlyBound: boolean;
        record: { status: string };
      };
      assert.equal(mark1Body.deviceNewlyBound, true);
      assert.equal(mark1Body.record.status, "PRESENT");

      // 3. Duplicate scan hits real PostgreSQL @@unique([sessionId, studentId]) -> 409
      const markDup = await fetch(`${baseUrl}/attendance/mark`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: student1Cookie },
        body: JSON.stringify({
          qrToken: startBody.qr.qrString,
          deviceId: `dev-itest-${suffix}`,
        }),
      });
      assert.equal(markDup.status, 409);
      const markDupBody = (await markDup.json()) as { code: string };
      assert.equal(markDupBody.code, "DUPLICATE_ATTENDANCE");

      // 4. Close session bulk-inserts ABSENT for student2 inside prisma.$transaction
      const closeRes = await fetch(`${baseUrl}/sessions/${sessionId}/close`, {
        method: "POST",
        headers: { cookie: teacherCookie },
      });
      assert.equal(closeRes.status, 200);
      const closeBody = (await closeRes.json()) as { absentMarked: number };
      assert.equal(closeBody.absentMarked, 1);

      const s2Record = await prisma.attendanceRecord.findUnique({
        where: {
          sessionId_studentId: { sessionId, studentId: student2.id },
        },
      });
      assert.equal(s2Record?.status, "ABSENT");

      // 5. Admin resets student1 bound device in PostgreSQL
      const resetRes = await fetch(
        `${baseUrl}/admin/users/${student1.id}/reset-device`,
        {
          method: "PATCH",
          headers: { cookie: adminCookie },
        },
      );
      assert.equal(resetRes.status, 200);
      const refreshedS1 = await prisma.user.findUnique({
        where: { id: student1.id },
        select: { boundDeviceId: true },
      });
      assert.equal(refreshedS1?.boundDeviceId, null);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
      shutdownAllSse();

      // Clean up test fixtures in dependency order
      await prisma.auditLog.deleteMany({
        where: { actorId: { in: [createdTeacher.id, adminUser.id] }, targetId: { not: null } },
      });
      await prisma.attendanceSession.deleteMany({
        where: { subjectId: createdSubject.id },
      });
      await prisma.enrollment.deleteMany({
        where: { subjectId: createdSubject.id },
      });
      await prisma.subject.deleteMany({ where: { id: createdSubject.id } });
      await prisma.user.deleteMany({
        where: { id: { in: [student1.id, student2.id, createdTeacher.id] } },
      });
      await prisma.classGroup.deleteMany({ where: { id: createdClass.id } });
    }
  },
);

test(
  "PostgreSQL integration: bulkImportStudentsFromXlsx creates users + enrollments in transaction and skips duplicates",
  { skip: !hasDb },
  async () => {
    const prisma = getPrisma();
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const mainBranch = await prisma.branch.findUnique({ where: { code: "MAIN" } });
    assert.ok(mainBranch);
    const cseDept = await prisma.department.findUnique({
      where: { branchId_code: { branchId: mainBranch.id, code: "CSE" } },
    });
    assert.ok(cseDept);
    const teacher = await prisma.user.findFirst({
      where: { branchId: mainBranch.id, role: "TEACHER" },
    });
    assert.ok(teacher);

    const cls = await prisma.classGroup.create({
      data: {
        branchId: mainBranch.id,
        departmentId: cseDept.id,
        name: `BULK-${suffix}`,
        semester: 3,
        academicYear: "2026-27",
      },
    });
    const subject = await prisma.subject.create({
      data: {
        branchId: mainBranch.id,
        departmentId: cseDept.id,
        classId: cls.id,
        teacherId: teacher.id,
        code: `BK${suffix.slice(-6)}`,
        name: "Bulk Import Course",
        credits: 3,
      },
    });

    const emailA = `bulk_a_${suffix}@main.edu`;
    const emailB = `bulk_b_${suffix}@main.edu`;

    try {
      const wb = new ExcelJS.Workbook();
      const sheet = wb.addWorksheet("Students");
      sheet.addRow(["Full Name", "Email", "Roll Number", "Class"]);
      sheet.addRow(["Bulk Student A", emailA, `BK-A-${suffix}`, cls.name]);
      sheet.addRow(["Bulk Student B", emailB, `BK-B-${suffix}`, cls.name]);
      const buffer = Buffer.from(await wb.xlsx.writeBuffer());

      const firstImport = await bulkImportStudentsFromXlsx({
        branchId: mainBranch.id,
        buffer,
      });
      assert.equal(firstImport.importedCount, 2);
      assert.equal(firstImport.enrollmentsCreated, 2);
      assert.equal(firstImport.skippedCount, 0);

      // Re-importing same workbook skips both duplicate emails cleanly
      const secondImport = await bulkImportStudentsFromXlsx({
        branchId: mainBranch.id,
        buffer,
      });
      assert.equal(secondImport.importedCount, 0);
      assert.equal(secondImport.skippedCount, 2);
    } finally {
      await prisma.user.deleteMany({
        where: { email: { in: [emailA, emailB] } },
      });
      await prisma.subject.deleteMany({ where: { id: subject.id } });
      await prisma.classGroup.deleteMany({ where: { id: cls.id } });
    }
  },
);
