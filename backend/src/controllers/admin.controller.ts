import bcrypt from "bcryptjs";
import type { NextFunction, RequestHandler, Response } from "express";
import { z } from "zod";
import { Prisma } from "../generated/prisma/client.js";
import { getPrisma } from "../lib/prisma.js";
import { computeBranchAnalytics } from "../services/adminAnalyticsService.js";
import { bulkImportStudentsFromXlsx } from "../services/bulkImportService.js";
import { sendEmail } from "../services/emailService.js";
import { buildAttendanceWorkbookBuffer } from "../services/excel.service.js";

// ---- Zod Schemas ----

export const createDepartmentSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().min(2).max(20),
  })
  .strict();

export const updateDepartmentSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    code: z.string().trim().min(2).max(20).optional(),
  })
  .strict()
  .refine((v) => v.name !== undefined || v.code !== undefined, {
    message: "At least one field must be provided",
  });

export const createClassSchema = z
  .object({
    name: z.string().trim().min(2).max(40),
    departmentId: z.string().trim().min(1).max(64),
    semester: z.number().int().min(1).max(12),
    academicYear: z.string().trim().min(4).max(20),
  })
  .strict();

export const updateClassSchema = z
  .object({
    name: z.string().trim().min(2).max(40).optional(),
    departmentId: z.string().trim().min(1).max(64).optional(),
    semester: z.number().int().min(1).max(12).optional(),
    academicYear: z.string().trim().min(4).max(20).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, {
    message: "At least one field must be provided",
  });

export const createSubjectSchema = z
  .object({
    code: z.string().trim().min(2).max(24),
    name: z.string().trim().min(2).max(120),
    departmentId: z.string().trim().min(1).max(64),
    classId: z.string().trim().min(1).max(64),
    teacherId: z.string().trim().min(1).max(64),
    credits: z.number().int().min(1).max(10).default(4),
  })
  .strict();

export const enrollStudentSchema = z
  .object({
    studentId: z.string().trim().min(1).max(64),
  })
  .strict();

export const updateSubjectSchema = z
  .object({
    code: z.string().trim().min(2).max(24).optional(),
    name: z.string().trim().min(2).max(120).optional(),
    departmentId: z.string().trim().min(1).max(64).optional(),
    classId: z.string().trim().min(1).max(64).optional(),
    teacherId: z.string().trim().min(1).max(64).optional(),
    credits: z.number().int().min(1).max(10).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, {
    message: "At least one field must be provided",
  });

export const createUserSchema = z
  .object({
    email: z.string().trim().email().max(255),
    password: z.string().min(8).max(128),
    fullName: z.string().trim().min(2).max(100),
    role: z.enum(["TEACHER", "STUDENT"]),
    rollNumber: z.string().trim().min(2).max(40).optional(),
    employeeId: z.string().trim().min(2).max(40).optional(),
    departmentId: z.string().trim().min(1).max(64).optional(),
    classId: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

export const updateUserSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    rollNumber: z.string().trim().min(2).max(40).nullable().optional(),
    employeeId: z.string().trim().min(2).max(40).nullable().optional(),
    departmentId: z.string().trim().min(1).max(64).nullable().optional(),
    classId: z.string().trim().min(1).max(64).nullable().optional(),
    isActive: z.boolean().optional(),
    isVerified: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, {
    message: "At least one field must be provided",
  });

function handlePrismaWriteError(
  err: unknown,
  res: Response,
  next: NextFunction,
): void {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({
        success: false,
        code: "CONFLICT",
        error: "A record with that unique value already exists in this branch",
      });
      return;
    }
    if (err.code === "P2003") {
      res.status(409).json({
        success: false,
        code: "DEPENDENCY_CONFLICT",
        error: "Cannot modify or delete record because dependent records exist",
      });
      return;
    }
  }
  next(err);
}

// ---- Overview & Analytics ----

export const getAnalytics: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();

    const [students, enrollments, subjects, sessions, records, totalClassGroups] =
      await Promise.all([
        prisma.user.findMany({
          where: {
            branchId: admin.branchId,
            role: "STUDENT",
            isActive: true,
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            rollNumber: true,
            classGroup: { select: { name: true } },
          },
        }),
        prisma.enrollment.findMany({
          where: { branchId: admin.branchId },
          select: { studentId: true, subjectId: true },
        }),
        prisma.subject.findMany({
          where: { branchId: admin.branchId },
          select: { id: true, code: true, name: true },
        }),
        prisma.attendanceSession.findMany({
          where: { branchId: admin.branchId },
          select: { id: true, subjectId: true, status: true },
        }),
        prisma.attendanceRecord.findMany({
          where: { session: { branchId: admin.branchId } },
          select: { sessionId: true, studentId: true, status: true },
        }),
        prisma.classGroup.count({
          where: { branchId: admin.branchId },
        }),
      ]);

    const analytics = computeBranchAnalytics({
      students: students.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        email: s.email,
        rollNumber: s.rollNumber,
        className: s.classGroup?.name ?? null,
      })),
      enrollments,
      subjects,
      sessions,
      records,
      totalClassGroups,
    });

    res.status(200).json({
      success: true,
      branch: admin.branch,
      ...analytics,
    });
  } catch (err) {
    next(err);
  }
};

export const getOverview: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();

    const [
      teacherCount,
      studentCount,
      subjectCount,
      activeSessions,
      recentSessions,
      students,
      enrollments,
      subjects,
      sessions,
      records,
      totalClassGroups,
    ] = await Promise.all([
      prisma.user.count({
        where: { branchId: admin.branchId, role: "TEACHER", isActive: true },
      }),
      prisma.user.count({
        where: { branchId: admin.branchId, role: "STUDENT", isActive: true },
      }),
      prisma.subject.count({
        where: { branchId: admin.branchId },
      }),
      prisma.attendanceSession.findMany({
        where: { branchId: admin.branchId, status: "ACTIVE" },
        include: {
          subject: { select: { code: true, name: true } },
          classGroup: { select: { name: true } },
          teacher: { select: { fullName: true } },
          _count: { select: { records: true } },
        },
        orderBy: { startedAt: "desc" },
      }),
      prisma.attendanceSession.findMany({
        where: { branchId: admin.branchId },
        include: {
          subject: { select: { code: true, name: true } },
          classGroup: { select: { name: true } },
          teacher: { select: { fullName: true } },
          records: { select: { status: true } },
        },
        orderBy: { startedAt: "desc" },
        take: 10,
      }),
      prisma.user.findMany({
        where: { branchId: admin.branchId, role: "STUDENT", isActive: true },
        select: {
          id: true,
          fullName: true,
          email: true,
          rollNumber: true,
          classGroup: { select: { name: true } },
        },
      }),
      prisma.enrollment.findMany({
        where: { branchId: admin.branchId },
        select: { studentId: true, subjectId: true },
      }),
      prisma.subject.findMany({
        where: { branchId: admin.branchId },
        select: { id: true, code: true, name: true },
      }),
      prisma.attendanceSession.findMany({
        where: { branchId: admin.branchId },
        select: { id: true, subjectId: true, status: true },
      }),
      prisma.attendanceRecord.findMany({
        where: { session: { branchId: admin.branchId } },
        select: { sessionId: true, studentId: true, status: true },
      }),
      prisma.classGroup.count({ where: { branchId: admin.branchId } }),
    ]);

    const analytics = computeBranchAnalytics({
      students: students.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        email: s.email,
        rollNumber: s.rollNumber,
        className: s.classGroup?.name ?? null,
      })),
      enrollments,
      subjects,
      sessions,
      records,
      totalClassGroups,
    });

    res.status(200).json({
      success: true,
      branch: admin.branch,
      metrics: {
        teacherCount,
        studentCount,
        subjectCount,
        activeSessionsCount: activeSessions.length,
        lowAttendanceStudentsCount: analytics.belowThresholdCount,
        branchAttendancePercentage: analytics.branchAttendancePercentage,
      },
      activeSessions: activeSessions.map((s) => ({
        ...s,
        classRoom: s.classGroup,
      })),
      recentSessions: recentSessions.map((s) => ({
        id: s.id,
        title: s.title,
        status: s.status,
        startedAt: s.startedAt.toISOString(),
        subject: s.subject,
        classRoom: s.classGroup,
        teacher: s.teacher,
        presentCount: s.records.filter((r) => r.status === "PRESENT").length,
        lateCount: s.records.filter((r) => r.status === "LATE").length,
        absentCount: s.records.filter((r) => r.status === "ABSENT").length,
      })),
    });
  } catch (err) {
    next(err);
  }
};

// ---- Departments CRUD ----

export const listDepartments: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();

    const departments = await prisma.department.findMany({
      where: { branchId: admin.branchId },
      include: {
        _count: {
          select: { classGroups: true, subjects: true, users: true },
        },
      },
      orderBy: { code: "asc" },
    });

    res.status(200).json({ success: true, departments });
  } catch (err) {
    next(err);
  }
};

export const createDepartment: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const body = req.validatedBody as z.infer<typeof createDepartmentSchema>;
    const prisma = getPrisma();

    const department = await prisma.department.create({
      data: {
        branchId: admin.branchId,
        name: body.name,
        code: body.code.toUpperCase(),
      },
    });

    res.status(201).json({ success: true, department });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const updateDepartment: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const id = String(req.params.id);
    const body = req.validatedBody as z.infer<typeof updateDepartmentSchema>;
    const prisma = getPrisma();

    const result = await prisma.department.updateMany({
      where: { id, branchId: admin.branchId },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.code !== undefined ? { code: body.code.toUpperCase() } : {}),
      },
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        code: "DEPARTMENT_NOT_FOUND",
        error: "Department not found in this branch",
      });
      return;
    }

    const department = await prisma.department.findFirst({
      where: { id, branchId: admin.branchId },
    });

    res.status(200).json({ success: true, department });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const deleteDepartment: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const id = String(req.params.id);
    const prisma = getPrisma();

    const deleted = await prisma.department.deleteMany({
      where: { id, branchId: admin.branchId },
    });

    if (deleted.count === 0) {
      res.status(404).json({
        success: false,
        code: "DEPARTMENT_NOT_FOUND",
        error: "Department not found in this branch",
      });
      return;
    }

    res.status(200).json({ success: true, message: "Department deleted" });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

// ---- Classes (ClassGroup) CRUD ----

export const listClasses: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();

    const classes = await prisma.classGroup.findMany({
      where: { branchId: admin.branchId },
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { students: true, subjects: true } },
      },
      orderBy: { name: "asc" },
    });

    res.status(200).json({ success: true, classes });
  } catch (err) {
    next(err);
  }
};

export const createClass: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const body = req.validatedBody as z.infer<typeof createClassSchema>;
    const prisma = getPrisma();

    const department = await prisma.department.findFirst({
      where: { id: body.departmentId, branchId: admin.branchId },
      select: { id: true },
    });

    if (!department) {
      res.status(404).json({
        success: false,
        code: "DEPARTMENT_NOT_FOUND",
        error: "Department not found in this branch",
      });
      return;
    }

    const created = await prisma.classGroup.create({
      data: {
        branchId: admin.branchId,
        departmentId: body.departmentId,
        name: body.name,
        semester: body.semester,
        academicYear: body.academicYear,
      },
    });

    res.status(201).json({ success: true, classGroup: created, classRoom: created });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const updateClass: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const id = String(req.params.id);
    const body = req.validatedBody as z.infer<typeof updateClassSchema>;
    const prisma = getPrisma();

    if (body.departmentId) {
      const dept = await prisma.department.findFirst({
        where: { id: body.departmentId, branchId: admin.branchId },
        select: { id: true },
      });
      if (!dept) {
        res.status(404).json({
          success: false,
          code: "DEPARTMENT_NOT_FOUND",
          error: "Department not found in this branch",
        });
        return;
      }
    }

    const result = await prisma.classGroup.updateMany({
      where: { id, branchId: admin.branchId },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.departmentId !== undefined
          ? { departmentId: body.departmentId }
          : {}),
        ...(body.semester !== undefined ? { semester: body.semester } : {}),
        ...(body.academicYear !== undefined
          ? { academicYear: body.academicYear }
          : {}),
      },
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        code: "CLASS_NOT_FOUND",
        error: "Class not found in this branch",
      });
      return;
    }

    const updated = await prisma.classGroup.findFirst({
      where: { id, branchId: admin.branchId },
    });

    res.status(200).json({ success: true, classGroup: updated, classRoom: updated });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const deleteClass: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const id = String(req.params.id);
    const prisma = getPrisma();

    const deleted = await prisma.classGroup.deleteMany({
      where: { id, branchId: admin.branchId },
    });

    if (deleted.count === 0) {
      res.status(404).json({
        success: false,
        code: "CLASS_NOT_FOUND",
        error: "Class not found in this branch",
      });
      return;
    }

    res.status(200).json({ success: true, message: "Class deleted" });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

// ---- Subjects CRUD ----

export const listSubjects: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();

    const subjects = await prisma.subject.findMany({
      where: { branchId: admin.branchId },
      include: {
        classGroup: { select: { id: true, name: true } },
        department: { select: { id: true, name: true, code: true } },
        teacher: { select: { id: true, fullName: true, employeeId: true } },
        _count: { select: { enrollments: true } },
      },
      orderBy: { code: "asc" },
    });

    res.status(200).json({
      success: true,
      subjects: subjects.map((s) => ({ ...s, classRoom: s.classGroup })),
    });
  } catch (err) {
    next(err);
  }
};

export const createSubject: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const body = req.validatedBody as z.infer<typeof createSubjectSchema>;
    const prisma = getPrisma();

    const [department, classGroup, teacher] = await Promise.all([
      prisma.department.findFirst({
        where: { id: body.departmentId, branchId: admin.branchId },
        select: { id: true },
      }),
      prisma.classGroup.findFirst({
        where: { id: body.classId, branchId: admin.branchId },
        select: { id: true },
      }),
      prisma.user.findFirst({
        where: {
          id: body.teacherId,
          branchId: admin.branchId,
          role: "TEACHER",
          isActive: true,
        },
        select: { id: true },
      }),
    ]);

    if (!department) {
      res.status(404).json({
        success: false,
        code: "DEPARTMENT_NOT_FOUND",
        error: "Department not found in this branch",
      });
      return;
    }
    if (!classGroup) {
      res.status(404).json({
        success: false,
        code: "CLASS_NOT_FOUND",
        error: "Class not found in this branch",
      });
      return;
    }
    if (!teacher) {
      res.status(404).json({
        success: false,
        code: "TEACHER_NOT_FOUND",
        error: "Active teacher not found in this branch",
      });
      return;
    }

    const created = await prisma.$transaction(async (tx) => {
      const subject = await tx.subject.create({
        data: {
          branchId: admin.branchId,
          code: body.code.toUpperCase(),
          name: body.name,
          departmentId: body.departmentId,
          classId: body.classId,
          teacherId: body.teacherId,
          credits: body.credits,
        },
      });

      const classStudents = await tx.user.findMany({
        where: {
          branchId: admin.branchId,
          role: "STUDENT",
          classId: body.classId,
        },
        select: { id: true },
      });

      if (classStudents.length > 0) {
        await tx.enrollment.createMany({
          data: classStudents.map((st) => ({
            branchId: admin.branchId,
            studentId: st.id,
            subjectId: subject.id,
          })),
          skipDuplicates: true,
        });
      }

      return subject;
    });

    res.status(201).json({ success: true, subject: created });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const updateSubject: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const id = String(req.params.id);
    const body = req.validatedBody as z.infer<typeof updateSubjectSchema>;
    const prisma = getPrisma();

    if (body.teacherId) {
      const teacher = await prisma.user.findFirst({
        where: {
          id: body.teacherId,
          branchId: admin.branchId,
          role: "TEACHER",
          isActive: true,
        },
        select: { id: true },
      });
      if (!teacher) {
        res.status(404).json({
          success: false,
          code: "TEACHER_NOT_FOUND",
          error: "Active teacher not found in this branch",
        });
        return;
      }
    }

    if (body.classId) {
      const cls = await prisma.classGroup.findFirst({
        where: { id: body.classId, branchId: admin.branchId },
        select: { id: true },
      });
      if (!cls) {
        res.status(404).json({
          success: false,
          code: "CLASS_NOT_FOUND",
          error: "Class not found in this branch",
        });
        return;
      }
    }

    const result = await prisma.subject.updateMany({
      where: { id, branchId: admin.branchId },
      data: {
        ...(body.code !== undefined ? { code: body.code.toUpperCase() } : {}),
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.departmentId !== undefined
          ? { departmentId: body.departmentId }
          : {}),
        ...(body.classId !== undefined ? { classId: body.classId } : {}),
        ...(body.teacherId !== undefined ? { teacherId: body.teacherId } : {}),
        ...(body.credits !== undefined ? { credits: body.credits } : {}),
      },
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        code: "SUBJECT_NOT_FOUND",
        error: "Subject not found in this branch",
      });
      return;
    }

    const subject = await prisma.subject.findFirst({
      where: { id, branchId: admin.branchId },
      include: {
        teacher: { select: { id: true, fullName: true, employeeId: true } },
        classGroup: { select: { id: true, name: true } },
      },
    });

    res.status(200).json({ success: true, subject });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const deleteSubject: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const id = String(req.params.id);
    const prisma = getPrisma();

    const deleted = await prisma.subject.deleteMany({
      where: { id, branchId: admin.branchId },
    });

    if (deleted.count === 0) {
      res.status(404).json({
        success: false,
        code: "SUBJECT_NOT_FOUND",
        error: "Subject not found in this branch",
      });
      return;
    }

    res.status(200).json({ success: true, message: "Subject deleted" });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const listSubjectEnrollments: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const subjectId = String(req.params.id);
    const prisma = getPrisma();

    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, branchId: admin.branchId },
      select: {
        id: true,
        code: true,
        name: true,
        classGroup: { select: { id: true, name: true } },
      },
    });

    if (!subject) {
      res.status(404).json({
        success: false,
        code: "SUBJECT_NOT_FOUND",
        error: "Subject not found in this branch",
      });
      return;
    }

    const [enrollments, allStudents] = await Promise.all([
      prisma.enrollment.findMany({
        where: { subjectId: subject.id, branchId: admin.branchId },
        include: {
          student: {
            select: {
              id: true,
              fullName: true,
              email: true,
              rollNumber: true,
              classGroup: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { student: { rollNumber: "asc" } },
      }),
      prisma.user.findMany({
        where: {
          branchId: admin.branchId,
          role: "STUDENT",
          isActive: true,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          rollNumber: true,
          classGroup: { select: { id: true, name: true } },
        },
        orderBy: [{ rollNumber: "asc" }, { fullName: "asc" }],
      }),
    ]);

    const enrolledIds = new Set(enrollments.map((e) => e.studentId));
    const enrolledStudents = enrollments.map((e) => ({
      id: e.student.id,
      fullName: e.student.fullName,
      email: e.student.email,
      rollNumber: e.student.rollNumber,
      classRoom: e.student.classGroup,
    }));
    const availableStudents = allStudents
      .filter((s) => !enrolledIds.has(s.id))
      .map((s) => ({
        id: s.id,
        fullName: s.fullName,
        email: s.email,
        rollNumber: s.rollNumber,
        classRoom: s.classGroup,
      }));

    res.status(200).json({
      success: true,
      subject: {
        id: subject.id,
        code: subject.code,
        name: subject.name,
        classRoom: subject.classGroup,
      },
      enrolledStudents,
      availableStudents,
    });
  } catch (err) {
    next(err);
  }
};

export const enrollStudentInSubject: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const subjectId = String(req.params.id);
    const body = req.validatedBody as z.infer<typeof enrollStudentSchema>;
    const prisma = getPrisma();

    const [subject, student] = await Promise.all([
      prisma.subject.findFirst({
        where: { id: subjectId, branchId: admin.branchId },
        select: { id: true },
      }),
      prisma.user.findFirst({
        where: {
          id: body.studentId,
          branchId: admin.branchId,
          role: "STUDENT",
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          rollNumber: true,
          classGroup: { select: { id: true, name: true } },
        },
      }),
    ]);

    if (!subject) {
      res.status(404).json({
        success: false,
        code: "SUBJECT_NOT_FOUND",
        error: "Subject not found in this branch",
      });
      return;
    }

    if (!student) {
      res.status(404).json({
        success: false,
        code: "STUDENT_NOT_FOUND",
        error: "Student not found in this branch",
      });
      return;
    }

    const existing = await prisma.enrollment.findUnique({
      where: {
        studentId_subjectId: {
          studentId: student.id,
          subjectId: subject.id,
        },
      },
      select: { id: true },
    });

    if (existing) {
      res.status(409).json({
        success: false,
        code: "ALREADY_ENROLLED",
        error: "Student is already enrolled in this subject",
      });
      return;
    }

    const enrollment = await prisma.enrollment.create({
      data: {
        branchId: admin.branchId,
        studentId: student.id,
        subjectId: subject.id,
      },
    });

    res.status(201).json({
      success: true,
      enrollment,
      student: {
        id: student.id,
        fullName: student.fullName,
        email: student.email,
        rollNumber: student.rollNumber,
        classRoom: student.classGroup,
      },
    });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const unenrollStudentFromSubject: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const admin = req.user!;
    const subjectId = String(req.params.id);
    const studentId = String(req.params.studentId);
    const prisma = getPrisma();

    const deleted = await prisma.enrollment.deleteMany({
      where: {
        branchId: admin.branchId,
        subjectId,
        studentId,
      },
    });

    if (deleted.count === 0) {
      res.status(404).json({
        success: false,
        code: "ENROLLMENT_NOT_FOUND",
        error: "Enrollment not found in this branch",
      });
      return;
    }

    res.status(200).json({ success: true, message: "Student unenrolled" });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

// ---- Users CRUD & Device Reset ----

export const listUsers: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();
    const roleFilter =
      req.query.role === "TEACHER" || req.query.role === "STUDENT"
        ? req.query.role
        : undefined;
    const classIdFilter =
      typeof req.query.classId === "string" && req.query.classId
        ? req.query.classId
        : undefined;

    const users = await prisma.user.findMany({
      where: {
        branchId: admin.branchId,
        ...(roleFilter
          ? { role: roleFilter }
          : { role: { in: ["TEACHER", "STUDENT"] } }),
        ...(classIdFilter ? { classId: classIdFilter } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        rollNumber: true,
        employeeId: true,
        boundDeviceId: true,
        deviceBoundAt: true,
        isVerified: true,
        isActive: true,
        department: { select: { id: true, name: true, code: true } },
        classGroup: { select: { id: true, name: true } },
        createdAt: true,
      },
      orderBy: [{ role: "asc" }, { fullName: "asc" }],
    });

    res.status(200).json({
      success: true,
      users: users.map((u) => ({
        ...u,
        classRoom: u.classGroup,
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const createUser: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const body = req.validatedBody as z.infer<typeof createUserSchema>;
    const prisma = getPrisma();

    const emailLower = body.email.toLowerCase();
    const existing = await prisma.user.findUnique({
      where: { email: emailLower },
      select: { id: true },
    });

    if (existing) {
      res.status(409).json({
        success: false,
        code: "EMAIL_EXISTS",
        error: "A user with this email already exists",
      });
      return;
    }

    if (body.departmentId) {
      const dept = await prisma.department.findFirst({
        where: { id: body.departmentId, branchId: admin.branchId },
        select: { id: true },
      });
      if (!dept) {
        res.status(404).json({
          success: false,
          code: "DEPARTMENT_NOT_FOUND",
          error: "Department not found in this branch",
        });
        return;
      }
    }

    if (body.classId) {
      const cls = await prisma.classGroup.findFirst({
        where: { id: body.classId, branchId: admin.branchId },
        select: { id: true },
      });
      if (!cls) {
        res.status(404).json({
          success: false,
          code: "CLASS_NOT_FOUND",
          error: "Class not found in this branch",
        });
        return;
      }
    }

    const passwordHash = await bcrypt.hash(body.password, 10);

    const created = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          branchId: admin.branchId,
          email: emailLower,
          passwordHash,
          fullName: body.fullName,
          role: body.role,
          rollNumber:
            body.role === "STUDENT" ? (body.rollNumber ?? null) : null,
          employeeId:
            body.role === "TEACHER" ? (body.employeeId ?? null) : null,
          departmentId: body.departmentId ?? null,
          classId: body.role === "STUDENT" ? (body.classId ?? null) : null,
          isVerified: true,
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          rollNumber: true,
          employeeId: true,
          boundDeviceId: true,
          isVerified: true,
          isActive: true,
        },
      });

      if (body.role === "STUDENT" && body.classId) {
        const classSubjects = await tx.subject.findMany({
          where: { branchId: admin.branchId, classId: body.classId },
          select: { id: true },
        });
        if (classSubjects.length > 0) {
          await tx.enrollment.createMany({
            data: classSubjects.map((sub) => ({
              branchId: admin.branchId,
              studentId: newUser.id,
              subjectId: sub.id,
            })),
            skipDuplicates: true,
          });
        }
      }

      return newUser;
    });

    res.status(201).json({
      success: true,
      user: created,
    });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const updateUser: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const id = String(req.params.id);
    const body = req.validatedBody as z.infer<typeof updateUserSchema>;
    const prisma = getPrisma();

    const existing = await prisma.user.findFirst({
      where: {
        id,
        branchId: admin.branchId,
        role: { in: ["TEACHER", "STUDENT"] },
      },
      select: { id: true, role: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        code: "USER_NOT_FOUND",
        error: "Teacher or student not found in this branch",
      });
      return;
    }

    if (body.departmentId) {
      const dept = await prisma.department.findFirst({
        where: { id: body.departmentId, branchId: admin.branchId },
        select: { id: true },
      });
      if (!dept) {
        res.status(404).json({
          success: false,
          code: "DEPARTMENT_NOT_FOUND",
          error: "Department not found in this branch",
        });
        return;
      }
    }

    if (body.classId) {
      const cls = await prisma.classGroup.findFirst({
        where: { id: body.classId, branchId: admin.branchId },
        select: { id: true },
      });
      if (!cls) {
        res.status(404).json({
          success: false,
          code: "CLASS_NOT_FOUND",
          error: "Class not found in this branch",
        });
        return;
      }
    }

    await prisma.user.updateMany({
      where: { id, branchId: admin.branchId },
      data: {
        ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
        ...(body.rollNumber !== undefined
          ? { rollNumber: body.rollNumber }
          : {}),
        ...(body.employeeId !== undefined
          ? { employeeId: body.employeeId }
          : {}),
        ...(body.departmentId !== undefined
          ? { departmentId: body.departmentId }
          : {}),
        ...(body.classId !== undefined ? { classId: body.classId } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.isVerified !== undefined
          ? { isVerified: body.isVerified }
          : {}),
      },
    });

    const updated = await prisma.user.findFirst({
      where: { id, branchId: admin.branchId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        rollNumber: true,
        employeeId: true,
        boundDeviceId: true,
        isVerified: true,
        isActive: true,
        department: { select: { id: true, name: true, code: true } },
        classGroup: { select: { id: true, name: true } },
      },
    });

    res.status(200).json({
      success: true,
      user: updated ? { ...updated, classRoom: updated.classGroup } : null,
    });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const deleteUser: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const id = String(req.params.id);
    const prisma = getPrisma();

    if (id === admin.id) {
      res.status(400).json({
        success: false,
        code: "CANNOT_DELETE_SELF",
        error: "You cannot delete your own Admin account",
      });
      return;
    }

    const deleted = await prisma.user.deleteMany({
      where: {
        id,
        branchId: admin.branchId,
        role: { in: ["TEACHER", "STUDENT"] },
      },
    });

    if (deleted.count === 0) {
      res.status(404).json({
        success: false,
        code: "USER_NOT_FOUND",
        error: "Teacher or student not found in this branch",
      });
      return;
    }

    res.status(200).json({ success: true, message: "User deleted" });
  } catch (err) {
    handlePrismaWriteError(err, res, next);
  }
};

export const resetStudentDevice: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const userId = String(req.params.id);
    const prisma = getPrisma();

    const student = await prisma.user.findFirst({
      where: {
        id: userId,
        branchId: admin.branchId,
        role: "STUDENT",
      },
      select: { id: true, fullName: true, boundDeviceId: true },
    });

    if (!student) {
      res.status(404).json({
        success: false,
        code: "STUDENT_NOT_FOUND",
        error: "Student not found in this branch",
      });
      return;
    }

    await prisma.$transaction([
      prisma.user.updateMany({
        where: { id: student.id, branchId: admin.branchId },
        data: { boundDeviceId: null, deviceBoundAt: null },
      }),
      prisma.auditLog.create({
        data: {
          branchId: admin.branchId,
          actorId: admin.id,
          action: "DEVICE_RESET",
          targetId: student.id,
          metadata: { previousDeviceId: student.boundDeviceId },
        },
      }),
      prisma.notification.create({
        data: {
          branchId: admin.branchId,
          userId: student.id,
          title: "Device Binding Reset",
          message:
            "Your bound device was reset by an Administrator. Your next login or QR scan will bind your current device.",
          type: "INFO",
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      message: `Bound device reset for ${student.fullName}`,
    });
  } catch (err) {
    next(err);
  }
};

// ---- Bulk Student Import (.xlsx) ----

export const bulkImportStudents: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();

    const fileBuffer =
      req.file?.buffer ?? (Buffer.isBuffer(req.body) ? req.body : null);
    if (!fileBuffer || fileBuffer.length === 0) {
      res.status(400).json({
        success: false,
        code: "FILE_REQUIRED",
        error: "Upload an .xlsx file in form field 'file' or raw xlsx body",
      });
      return;
    }

    const defaultClassId =
      typeof req.body?.classId === "string" && req.body.classId.trim()
        ? req.body.classId.trim()
        : typeof req.query.classId === "string" && req.query.classId.trim()
          ? req.query.classId.trim()
          : undefined;

    const result = await bulkImportStudentsFromXlsx({
      branchId: admin.branchId,
      buffer: fileBuffer,
      ...(defaultClassId ? { defaultClassId } : {}),
    });

    await prisma.auditLog.create({
      data: {
        branchId: admin.branchId,
        actorId: admin.id,
        action: "BULK_STUDENT_IMPORT",
        metadata: {
          totalRows: result.totalRows,
          importedCount: result.importedCount,
          skippedCount: result.skippedCount,
          enrollmentsCreated: result.enrollmentsCreated,
        },
      },
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes("header row") || err.message.includes("worksheet"))
    ) {
      res.status(400).json({
        success: false,
        code: "INVALID_WORKBOOK",
        error: err.message,
      });
      return;
    }
    next(err);
  }
};

// ---- Academics, Alerts & Excel Export ----

export const getAcademics: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();

    const [departments, classes, subjects, teachers] = await Promise.all([
      prisma.department.findMany({
        where: { branchId: admin.branchId },
        orderBy: { code: "asc" },
      }),
      prisma.classGroup.findMany({
        where: { branchId: admin.branchId },
        include: {
          department: { select: { id: true, name: true, code: true } },
          _count: { select: { students: true, subjects: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.subject.findMany({
        where: { branchId: admin.branchId },
        include: {
          classGroup: { select: { id: true, name: true } },
          department: { select: { id: true, name: true, code: true } },
          teacher: { select: { id: true, fullName: true, employeeId: true } },
          _count: { select: { enrollments: true } },
        },
        orderBy: { code: "asc" },
      }),
      prisma.user.findMany({
        where: { branchId: admin.branchId, role: "TEACHER", isActive: true },
        select: { id: true, fullName: true, employeeId: true, email: true },
        orderBy: { fullName: "asc" },
      }),
    ]);

    res.status(200).json({
      success: true,
      departments,
      classes,
      subjects: subjects.map((s) => ({
        ...s,
        classRoom: s.classGroup,
      })),
      teachers,
    });
  } catch (err) {
    next(err);
  }
};

export const sendLowAttendanceAlerts: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();

    const [students, enrollments, closedSessions, records] = await Promise.all([
      prisma.user.findMany({
        where: { branchId: admin.branchId, role: "STUDENT", isActive: true },
        select: { id: true, fullName: true, email: true, rollNumber: true },
      }),
      prisma.enrollment.findMany({
        where: { branchId: admin.branchId },
        include: { subject: { select: { id: true, code: true, name: true } } },
      }),
      prisma.attendanceSession.findMany({
        where: { branchId: admin.branchId, status: "CLOSED" },
        select: { id: true, subjectId: true },
      }),
      prisma.attendanceRecord.findMany({
        where: { session: { branchId: admin.branchId } },
        select: { sessionId: true, studentId: true, status: true },
      }),
    ]);

    const sessionsBySubject = new Map<string, string[]>();
    for (const ses of closedSessions) {
      const arr = sessionsBySubject.get(ses.subjectId) ?? [];
      arr.push(ses.id);
      sessionsBySubject.set(ses.subjectId, arr);
    }

    const recordMap = new Map<string, string>();
    for (const rec of records) {
      recordMap.set(`${rec.sessionId}:${rec.studentId}`, rec.status);
    }

    const studentById = new Map(students.map((s) => [s.id, s]));
    const alerted: Array<{
      studentId: string;
      fullName: string;
      email: string;
      subjectCode: string;
      percentage: number;
    }> = [];

    for (const enr of enrollments) {
      const sesIds = sessionsBySubject.get(enr.subjectId) ?? [];
      if (sesIds.length === 0) continue;

      let attended = 0;
      for (const sid of sesIds) {
        const st = recordMap.get(`${sid}:${enr.studentId}`);
        if (st === "PRESENT" || st === "LATE") {
          attended += 1;
        }
      }

      const percentage = Math.round((attended / sesIds.length) * 100);
      if (percentage < 75) {
        const student = studentById.get(enr.studentId);
        if (!student) continue;

        await prisma.notification.create({
          data: {
            branchId: admin.branchId,
            userId: student.id,
            title: `Low Attendance Alert (${enr.subject.code})`,
            message: `Your attendance in ${enr.subject.code} ${enr.subject.name} is ${percentage}% (below the required 75% threshold).`,
            type: "ALERT",
          },
        });

        await sendEmail({
          to: student.email,
          subject: `[${admin.branch.name}] Attendance Shortage Warning — ${enr.subject.code}`,
          text: `Hello ${student.fullName},\n\nYour attendance in ${enr.subject.code} (${enr.subject.name}) is currently ${percentage}%, which is below the 75% requirement.\n\nPlease attend upcoming sessions regularly.\n`,
        });

        alerted.push({
          studentId: student.id,
          fullName: student.fullName,
          email: student.email,
          subjectCode: enr.subject.code,
          percentage,
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        branchId: admin.branchId,
        actorId: admin.id,
        action: "LOW_ATTENDANCE_ALERT",
        metadata: { alertsDispatched: alerted.length },
      },
    });

    res.status(200).json({
      success: true,
      alertsDispatched: alerted.length,
      alerted,
    });
  } catch (err) {
    next(err);
  }
};

export const exportBranchReport: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!;
    const prisma = getPrisma();
    const classId =
      typeof req.query.classId === "string" && req.query.classId
        ? req.query.classId
        : undefined;
    const subjectId =
      typeof req.query.subjectId === "string" && req.query.subjectId
        ? req.query.subjectId
        : undefined;

    const records = await prisma.attendanceRecord.findMany({
      where: {
        session: {
          branchId: admin.branchId,
          ...(classId ? { classId } : {}),
          ...(subjectId ? { subjectId } : {}),
        },
      },
      include: {
        student: { select: { fullName: true, rollNumber: true } },
        session: {
          include: {
            subject: { select: { code: true, name: true } },
            classGroup: { select: { name: true } },
            teacher: { select: { fullName: true } },
          },
        },
      },
      orderBy: { markedAt: "desc" },
      take: 10000,
    });

    const buffer = await buildAttendanceWorkbookBuffer(
      admin.branch.name,
      records.map((r) => ({
        date: r.session.startedAt.toISOString().slice(0, 10),
        subjectCode: r.session.subject.code,
        subjectName: r.session.subject.name,
        className: r.session.classGroup.name,
        teacherName: r.session.teacher.fullName,
        rollNumber: r.student.rollNumber ?? "-",
        studentName: r.student.fullName,
        status: r.status,
        markedBy: r.markedBy,
        markedAt: r.markedAt.toISOString(),
      })),
    );

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="branch-attendance-report.xlsx"',
    );
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
};
