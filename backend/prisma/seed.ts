import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run seed script");
}

const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash("Password123!", 10);

  // 1. Seed 1 Branch ("Main Branch")
  const mainBranch = await prisma.branch.upsert({
    where: { code: "MAIN" },
    update: { name: "Main Branch", isActive: true },
    create: {
      name: "Main Branch",
      code: "MAIN",
      address: "Central Academic Campus, Block A",
      isActive: true,
    },
  });

  // 2. Seed 1 Department
  const cseDept = await prisma.department.upsert({
    where: { branchId_code: { branchId: mainBranch.id, code: "CSE" } },
    update: { name: "Computer Science & Engineering" },
    create: {
      branchId: mainBranch.id,
      code: "CSE",
      name: "Computer Science & Engineering",
    },
  });

  // 3. Seed 1 ADMIN / Manager account
  await prisma.user.upsert({
    where: { email: "admin@main.edu" },
    update: {},
    create: {
      branchId: mainBranch.id,
      email: "admin@main.edu",
      passwordHash,
      fullName: "Dr. Elena Vance",
      role: "ADMIN",
      employeeId: "ADM-001",
      departmentId: cseDept.id,
      isVerified: true,
    },
  });

  // 4. Seed 4 TEACHER accounts
  const teacherSpecs = [
    { email: "teacher1@main.edu", fullName: "Prof. Marcus Sterling", employeeId: "TCH-101" },
    { email: "teacher2@main.edu", fullName: "Prof. Priya Nair", employeeId: "TCH-102" },
    { email: "teacher3@main.edu", fullName: "Prof. David Chen", employeeId: "TCH-103" },
    { email: "teacher4@main.edu", fullName: "Prof. Sarah Jenkins", employeeId: "TCH-104" },
  ];

  const teachers = [];
  for (const spec of teacherSpecs) {
    const teacher = await prisma.user.upsert({
      where: { email: spec.email },
      update: {},
      create: {
        branchId: mainBranch.id,
        email: spec.email,
        passwordHash,
        fullName: spec.fullName,
        role: "TEACHER",
        employeeId: spec.employeeId,
        departmentId: cseDept.id,
        isVerified: true,
      },
    });
    teachers.push(teacher);
  }

  // 5. Seed 4 ClassGroups & 4 Subjects (one per teacher)
  const classSubjectSpecs = [
    {
      className: "CS-3A",
      semester: 3,
      subjectCode: "CS301",
      subjectName: "Distributed Systems",
      teacherId: teachers[0]!.id,
    },
    {
      className: "CS-3B",
      semester: 3,
      subjectCode: "CS302",
      subjectName: "Database Management Systems",
      teacherId: teachers[1]!.id,
    },
    {
      className: "CS-5A",
      semester: 5,
      subjectCode: "CS501",
      subjectName: "Operating Systems",
      teacherId: teachers[2]!.id,
    },
    {
      className: "CS-5B",
      semester: 5,
      subjectCode: "CS502",
      subjectName: "Computer Networks",
      teacherId: teachers[3]!.id,
    },
  ];

  const classGroups = [];
  const subjects = [];
  for (const spec of classSubjectSpecs) {
    const classGroup = await prisma.classGroup.upsert({
      where: {
        branchId_name_academicYear: {
          branchId: mainBranch.id,
          name: spec.className,
          academicYear: "2026-27",
        },
      },
      update: {},
      create: {
        branchId: mainBranch.id,
        departmentId: cseDept.id,
        name: spec.className,
        semester: spec.semester,
        academicYear: "2026-27",
      },
    });
    classGroups.push(classGroup);

    const subject = await prisma.subject.upsert({
      where: {
        branchId_code_classId: {
          branchId: mainBranch.id,
          code: spec.subjectCode,
          classId: classGroup.id,
        },
      },
      update: {},
      create: {
        branchId: mainBranch.id,
        departmentId: cseDept.id,
        classId: classGroup.id,
        teacherId: spec.teacherId,
        code: spec.subjectCode,
        name: spec.subjectName,
        credits: 4,
      },
    });
    subjects.push(subject);
  }

  // 6. Seed Sample Students across all 4 ClassGroups & enroll them
  const studentSpecs = [
    { email: "student1@main.edu", fullName: "Aarav Sharma", rollNumber: "CS26001", classIdx: 0 },
    { email: "student2@main.edu", fullName: "Maya Patel", rollNumber: "CS26002", classIdx: 0 },
    { email: "student3@main.edu", fullName: "Liam O'Connor", rollNumber: "CS26003", classIdx: 0 },
    { email: "student4@main.edu", fullName: "Zoya Khan", rollNumber: "CS26004", classIdx: 1 },
    { email: "student5@main.edu", fullName: "Ethan Brooks", rollNumber: "CS26005", classIdx: 1 },
    { email: "student6@main.edu", fullName: "Neha Verma", rollNumber: "CS26006", classIdx: 1 },
    { email: "student7@main.edu", fullName: "Noah Kim", rollNumber: "CS26007", classIdx: 2 },
    { email: "student8@main.edu", fullName: "Sofia Rodriguez", rollNumber: "CS26008", classIdx: 2 },
    { email: "student9@main.edu", fullName: "Lucas Meyer", rollNumber: "CS26009", classIdx: 2 },
    { email: "student10@main.edu", fullName: "Ananya Iyer", rollNumber: "CS26010", classIdx: 3 },
    { email: "student11@main.edu", fullName: "Daniel Park", rollNumber: "CS26011", classIdx: 3 },
    { email: "student12@main.edu", fullName: "Chloe Martin", rollNumber: "CS26012", classIdx: 3 },
  ];

  const students = [];
  for (const st of studentSpecs) {
    const classGroup = classGroups[st.classIdx]!;
    const subject = subjects[st.classIdx]!;
    const student = await prisma.user.upsert({
      where: { email: st.email },
      update: {},
      create: {
        branchId: mainBranch.id,
        email: st.email,
        passwordHash,
        fullName: st.fullName,
        role: "STUDENT",
        rollNumber: st.rollNumber,
        departmentId: cseDept.id,
        classId: classGroup.id,
        isVerified: true,
      },
    });
    students.push({ student, classIdx: st.classIdx });

    await prisma.enrollment.upsert({
      where: {
        studentId_subjectId: {
          studentId: student.id,
          subjectId: subject.id,
        },
      },
      update: {},
      create: {
        branchId: mainBranch.id,
        studentId: student.id,
        subjectId: subject.id,
      },
    });
  }

  // 7. Seed sample historical AttendanceSessions & Records for CS301
  const existingSessions = await prisma.attendanceSession.count({
    where: { branchId: mainBranch.id },
  });

  if (existingSessions === 0) {
    const cs301 = subjects[0]!;
    const cs3A = classGroups[0]!;
    const cs3AStudents = students.filter((s) => s.classIdx === 0).map((s) => s.student);

    for (let i = 4; i >= 1; i--) {
      const startedAt = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const closedAt = new Date(startedAt.getTime() + 50 * 60 * 1000);
      const session = await prisma.attendanceSession.create({
        data: {
          branchId: mainBranch.id,
          subjectId: cs301.id,
          classId: cs3A.id,
          teacherId: cs301.teacherId,
          title: `Lecture ${5 - i}: Core Concepts`,
          status: "CLOSED",
          qrSecret: crypto.randomBytes(32).toString("hex"),
          lat: 28.6139,
          lng: 77.209,
          radiusMeters: 50,
          lateAfterMinutes: 10,
          startedAt,
          closedAt,
        },
      });

      for (let idx = 0; idx < cs3AStudents.length; idx++) {
        const st = cs3AStudents[idx]!;
        const isAbsent = idx === 0 && i <= 2;
        const isLate = idx === 2 && i === 1;
        await prisma.attendanceRecord.create({
          data: {
            sessionId: session.id,
            studentId: st.id,
            status: isAbsent ? "ABSENT" : isLate ? "LATE" : "PRESENT",
            markedAt: new Date(startedAt.getTime() + (isLate ? 12 : 2) * 60 * 1000),
            distanceMeters: isAbsent ? null : 14.2,
            markedBy: isAbsent ? "TEACHER_OVERRIDE" : "QR_SCAN",
            overrideReason: isAbsent ? "Auto-marked absent on session close" : null,
          },
        });
      }
    }

    await prisma.notification.create({
      data: {
        branchId: mainBranch.id,
        userId: cs3AStudents[0]!.id,
        title: "Attendance Warning (<75%)",
        message: "Your attendance in CS301 Distributed Systems is currently 50%. Please attend upcoming lectures.",
        type: "WARNING",
      },
    });
  }

  console.log(
    "Seed completed: 1 Main Branch, 1 Admin, 4 Teachers, 1 Department, 4 ClassGroups, 4 Subjects, 12 Students.",
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
