import crypto from "node:crypto";
import type { RequestHandler } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import { buildAttendanceWorkbookBuffer } from "../services/excelExportService.js";
import { generateQrToken } from "../services/qr.service.js";
import {
  addClient,
  broadcastToSession,
  hasActiveSessionInterval,
  removeSession,
  startSessionInterval,
  stopSessionInterval,
} from "../services/sse.service.js";

export const startSessionSchema = z
  .object({
    subjectId: z.string().trim().min(1).max(64),
    title: z.string().trim().min(1).max(120).optional(),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    radiusMeters: z.number().int().min(10).max(500).default(50),
    lateAfterMinutes: z.number().int().min(1).max(60).default(10),
  })
  .strict();

export const overrideSchema = z
  .object({
    studentId: z.string().trim().min(1).max(64),
    status: z.enum(["PRESENT", "LATE", "ABSENT", "EXCUSED"]),
    notes: z.string().trim().max(240).optional(),
  })
  .strict();

export const getTeacherSubjects: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const prisma = getPrisma();

    const subjects = await prisma.subject.findMany({
      where: {
        branchId: user.branchId,
        ...(user.role === "TEACHER" ? { teacherId: user.id } : {}),
      },
      include: {
        classGroup: { select: { id: true, name: true, semester: true } },
        department: { select: { id: true, name: true, code: true } },
        teacher: { select: { id: true, fullName: true } },
        _count: {
          select: {
            enrollments: true,
            attendanceSessions: true,
          },
        },
        attendanceSessions: {
          where: { status: "ACTIVE" },
          select: { id: true, startedAt: true, radiusMeters: true },
          take: 1,
        },
      },
      orderBy: { code: "asc" },
    });

    res.status(200).json({
      success: true,
      subjects: subjects.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        credits: s.credits,
        classRoom: s.classGroup,
        department: s.department,
        teacher: s.teacher,
        enrolledCount: s._count.enrollments,
        totalSessions: s._count.attendanceSessions,
        activeSession: s.attendanceSessions[0] ?? null,
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const getActiveSessions: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const prisma = getPrisma();

    const sessions = await prisma.attendanceSession.findMany({
      where: {
        branchId: user.branchId,
        status: "ACTIVE",
        ...(user.role === "TEACHER" ? { teacherId: user.id } : {}),
      },
      include: {
        subject: { select: { id: true, code: true, name: true } },
        classGroup: { select: { id: true, name: true } },
        teacher: { select: { id: true, fullName: true } },
        _count: { select: { records: true } },
      },
      orderBy: { startedAt: "desc" },
    });

    res.status(200).json({
      success: true,
      sessions: sessions.map((s) => ({
        ...s,
        classRoom: s.classGroup,
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const getSessionHistory: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const prisma = getPrisma();

    const sessions = await prisma.attendanceSession.findMany({
      where: {
        branchId: user.branchId,
        ...(user.role === "TEACHER" ? { teacherId: user.id } : {}),
      },
      include: {
        subject: { select: { id: true, code: true, name: true } },
        classGroup: { select: { id: true, name: true } },
        teacher: { select: { id: true, fullName: true } },
        records: { select: { status: true } },
      },
      orderBy: { startedAt: "desc" },
      take: 30,
    });

    res.status(200).json({
      success: true,
      sessions: sessions.map((s) => ({
        id: s.id,
        title: s.title,
        status: s.status,
        startedAt: s.startedAt.toISOString(),
        closedAt: s.closedAt ? s.closedAt.toISOString() : null,
        radiusMeters: s.radiusMeters,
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

export const startSession: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const body = req.validatedBody as z.infer<typeof startSessionSchema>;
    const prisma = getPrisma();

    const subject = await prisma.subject.findFirst({
      where: {
        id: body.subjectId,
        branchId: user.branchId,
      },
      include: {
        classGroup: { select: { id: true, name: true } },
      },
    });

    if (!subject) {
      res.status(404).json({
        success: false,
        code: "SUBJECT_NOT_FOUND",
        error: "Subject not found in your branch",
      });
      return;
    }

    if (subject.teacherId !== user.id) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        error: "You are not assigned to teach this subject",
      });
      return;
    }

    const [branchActiveCount, existingForSubject] = await Promise.all([
      prisma.attendanceSession.count({
        where: { branchId: user.branchId, status: "ACTIVE" },
      }),
      prisma.attendanceSession.findFirst({
        where: {
          branchId: user.branchId,
          subjectId: subject.id,
          status: "ACTIVE",
        },
        select: { id: true },
      }),
    ]);

    if (existingForSubject) {
      res.status(409).json({
        success: false,
        code: "SESSION_ALREADY_ACTIVE",
        error: "An active session already exists for this subject",
        existingSessionId: existingForSubject.id,
      });
      return;
    }

    if (branchActiveCount >= env.MAX_ACTIVE_SESSIONS_PER_BRANCH) {
      res.status(409).json({
        success: false,
        code: "MAX_CONCURRENT_SESSIONS",
        error: `Maximum of ${env.MAX_ACTIVE_SESSIONS_PER_BRANCH} simultaneous live sessions reached for ${user.branch.name}.`,
      });
      return;
    }

    const qrSecret = crypto.randomBytes(32).toString("hex");
    const session = await prisma.attendanceSession.create({
      data: {
        branchId: user.branchId,
        subjectId: subject.id,
        classId: subject.classId,
        teacherId: user.id,
        title: body.title ?? `${subject.code} Live Lecture`,
        status: "ACTIVE",
        qrSecret,
        lat: body.latitude,
        lng: body.longitude,
        radiusMeters: body.radiusMeters,
        lateAfterMinutes: body.lateAfterMinutes,
      },
      include: {
        subject: { select: { id: true, code: true, name: true } },
        classGroup: { select: { id: true, name: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        branchId: user.branchId,
        actorId: user.id,
        action: "SESSION_START",
        targetId: session.id,
        metadata: {
          subjectCode: subject.code,
          radiusMeters: body.radiusMeters,
        },
      },
    });

    startSessionInterval(
      session.id,
      () => {
        const nextQr = generateQrToken(session.id, session.qrSecret);
        broadcastToSession(session.id, "qr_refresh", nextQr);
      },
      15_000,
    );

    const initialQr = generateQrToken(session.id, session.qrSecret);

    res.status(201).json({
      success: true,
      session: {
        ...session,
        classRoom: session.classGroup,
      },
      qr: initialQr,
    });
  } catch (err) {
    next(err);
  }
};

export const getSessionDetails: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const sessionId = String(req.params.id);
    const prisma = getPrisma();

    const session = await prisma.attendanceSession.findFirst({
      where: {
        id: sessionId,
        branchId: user.branchId,
      },
      include: {
        subject: { select: { id: true, code: true, name: true } },
        classGroup: { select: { id: true, name: true } },
        teacher: { select: { id: true, fullName: true } },
        records: {
          include: {
            student: {
              select: {
                id: true,
                fullName: true,
                rollNumber: true,
                email: true,
              },
            },
          },
          orderBy: { markedAt: "desc" },
        },
      },
    });

    if (!session) {
      res.status(404).json({
        success: false,
        code: "SESSION_NOT_FOUND",
        error: "Attendance session not found",
      });
      return;
    }

    if (user.role === "TEACHER" && session.teacherId !== user.id) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        error: "You do not have access to this session",
      });
      return;
    }

    const enrolledStudents = await prisma.enrollment.findMany({
      where: { subjectId: session.subjectId, branchId: user.branchId },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            rollNumber: true,
            email: true,
            boundDeviceId: true,
          },
        },
      },
      orderBy: { student: { rollNumber: "asc" } },
    });

    res.status(200).json({
      success: true,
      session: {
        id: session.id,
        title: session.title,
        status: session.status,
        latitude: session.lat,
        longitude: session.lng,
        radiusMeters: session.radiusMeters,
        lateAfterMinutes: session.lateAfterMinutes,
        startedAt: session.startedAt.toISOString(),
        closedAt: session.closedAt ? session.closedAt.toISOString() : null,
        subject: session.subject,
        classRoom: session.classGroup,
        teacher: session.teacher,
      },
      qr:
        session.status === "ACTIVE"
          ? generateQrToken(session.id, session.qrSecret)
          : null,
      records: session.records.map((r) => ({
        id: r.id,
        studentId: r.studentId,
        fullName: r.student.fullName,
        rollNumber: r.student.rollNumber,
        status: r.status,
        markedAt: r.markedAt.toISOString(),
        distanceMeters: r.distanceMeters,
        markedBy: r.markedBy,
        notes: r.overrideReason,
      })),
      enrolledStudents: enrolledStudents.map((e) => e.student),
    });
  } catch (err) {
    next(err);
  }
};

export const streamSession: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const sessionId = String(req.params.id);
    const prisma = getPrisma();

    const session = await prisma.attendanceSession.findFirst({
      where: {
        id: sessionId,
        branchId: user.branchId,
      },
      select: {
        id: true,
        status: true,
        teacherId: true,
        subjectId: true,
        qrSecret: true,
      },
    });

    if (!session) {
      res.status(404).json({
        success: false,
        code: "SESSION_NOT_FOUND",
        error: "Session not found",
      });
      return;
    }

    if (session.teacherId !== user.id) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        error: "You do not have access to this live stream",
      });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    addClient(session.id, res);

    if (session.status === "CLOSED") {
      broadcastToSession(session.id, "session_closed", {
        sessionId: session.id,
      });
      removeSession(session.id);
      return;
    }

    if (!hasActiveSessionInterval(session.id)) {
      startSessionInterval(
        session.id,
        () => {
          const nextQr = generateQrToken(session.id, session.qrSecret);
          broadcastToSession(session.id, "qr_refresh", nextQr);
        },
        15_000,
      );
    }

    const [presentCount, lateCount, totalEnrolled] = await Promise.all([
      prisma.attendanceRecord.count({
        where: {
          sessionId: session.id,
          session: { branchId: user.branchId },
          status: "PRESENT",
        },
      }),
      prisma.attendanceRecord.count({
        where: {
          sessionId: session.id,
          session: { branchId: user.branchId },
          status: "LATE",
        },
      }),
      prisma.enrollment.count({
        where: { subjectId: session.subjectId, branchId: user.branchId },
      }),
    ]);

    const currentQr = generateQrToken(session.id, session.qrSecret);
    res.write(`event: qr_refresh\ndata: ${JSON.stringify(currentQr)}\n\n`);
    res.write(
      `event: init\ndata: ${JSON.stringify({
        sessionId: session.id,
        status: session.status,
        presentCount,
        lateCount,
        totalEnrolled,
        qr: currentQr,
      })}\n\n`,
    );
  } catch (err) {
    next(err);
  }
};

export const closeSession: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const sessionId = String(req.params.id);
    const prisma = getPrisma();

    const session = await prisma.attendanceSession.findFirst({
      where: { id: sessionId, branchId: user.branchId },
    });

    if (!session) {
      res.status(404).json({
        success: false,
        code: "SESSION_NOT_FOUND",
        error: "Session not found",
      });
      return;
    }

    if (session.teacherId !== user.id) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        error: "Only the session owner can close this session",
      });
      return;
    }

    stopSessionInterval(session.id);

    if (session.status === "CLOSED") {
      removeSession(session.id);
      res.status(200).json({
        success: true,
        message: "Session already closed",
        session,
      });
      return;
    }

    const closedAt = new Date();
    const { closed, absentInserted } = await prisma.$transaction(async (tx) => {
      const closedSession = await tx.attendanceSession.update({
        where: { id: session.id, branchId: user.branchId },
        data: { status: "CLOSED", closedAt },
      });

      const [enrolled, existingRecords] = await Promise.all([
        tx.enrollment.findMany({
          where: { subjectId: session.subjectId, branchId: user.branchId },
          select: { studentId: true },
        }),
        tx.attendanceRecord.findMany({
          where: { sessionId: session.id },
          select: { studentId: true },
        }),
      ]);

      const alreadyMarkedIds = new Set(existingRecords.map((r) => r.studentId));
      const missingStudents = enrolled.filter(
        (e) => !alreadyMarkedIds.has(e.studentId),
      );

      let inserted = 0;
      if (missingStudents.length > 0) {
        const created = await tx.attendanceRecord.createMany({
          data: missingStudents.map((e) => ({
            sessionId: session.id,
            studentId: e.studentId,
            status: "ABSENT",
            markedAt: closedAt,
            markedBy: "TEACHER_OVERRIDE",
            overrideReason: "Auto-marked absent on session close",
          })),
          skipDuplicates: true,
        });
        inserted = created.count;
      }

      await tx.auditLog.create({
        data: {
          branchId: user.branchId,
          actorId: user.id,
          action: "SESSION_CLOSE",
          targetId: session.id,
          metadata: { absentMarked: inserted },
        },
      });

      return { closed: closedSession, absentInserted: inserted };
    });

    broadcastToSession(session.id, "session_closed", {
      sessionId: session.id,
      closedAt: closedAt.toISOString(),
      absentMarked: absentInserted,
    });
    removeSession(session.id);

    res.status(200).json({
      success: true,
      message: "Session closed successfully",
      absentMarked: absentInserted,
      session: closed,
    });
  } catch (err) {
    next(err);
  }
};

export const overrideSessionStudent: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const user = req.user!;
    const sessionId = String(req.params.id);
    const body = req.validatedBody as z.infer<typeof overrideSchema>;
    const prisma = getPrisma();

    const session = await prisma.attendanceSession.findFirst({
      where: { id: sessionId, branchId: user.branchId },
    });

    if (!session) {
      res.status(404).json({
        success: false,
        code: "SESSION_NOT_FOUND",
        error: "Session not found",
      });
      return;
    }

    if (user.role === "TEACHER" && session.teacherId !== user.id) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        error: "You do not have permission to modify this session",
      });
      return;
    }

    const student = await prisma.user.findFirst({
      where: {
        id: body.studentId,
        branchId: user.branchId,
        role: "STUDENT",
        isActive: true,
      },
      select: { id: true, fullName: true, rollNumber: true },
    });

    if (!student) {
      res.status(404).json({
        success: false,
        code: "STUDENT_NOT_FOUND",
        error: "Student not found in this branch",
      });
      return;
    }

    const record = await prisma.attendanceRecord.upsert({
      where: {
        sessionId_studentId: {
          sessionId: session.id,
          studentId: student.id,
        },
      },
      update: {
        status: body.status,
        markedBy: "TEACHER_OVERRIDE",
        overrideReason: body.notes ?? "Manual override by instructor",
      },
      create: {
        sessionId: session.id,
        studentId: student.id,
        status: body.status,
        markedBy: "TEACHER_OVERRIDE",
        overrideReason: body.notes ?? "Manual override by instructor",
      },
    });

    const [presentCount, lateCount] = await Promise.all([
      prisma.attendanceRecord.count({
        where: {
          sessionId: session.id,
          session: { branchId: user.branchId },
          status: "PRESENT",
        },
      }),
      prisma.attendanceRecord.count({
        where: {
          sessionId: session.id,
          session: { branchId: user.branchId },
          status: "LATE",
        },
      }),
    ]);

    broadcastToSession(session.id, "attendance_marked", {
      recordId: record.id,
      studentId: student.id,
      fullName: student.fullName,
      rollNumber: student.rollNumber,
      status: record.status,
      markedAt: record.markedAt.toISOString(),
      distanceMeters: record.distanceMeters,
      markedBy: record.markedBy,
      presentCount,
      lateCount,
    });

    await prisma.auditLog.create({
      data: {
        branchId: user.branchId,
        actorId: user.id,
        action: "MANUAL_OVERRIDE",
        targetId: record.id,
        metadata: {
          sessionId: session.id,
          studentId: student.id,
          status: body.status,
        },
      },
    });

    res.status(200).json({
      success: true,
      record,
    });
  } catch (err) {
    next(err);
  }
};

export const exportTeacherReport: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const prisma = getPrisma();
    const subjectId =
      typeof req.query.subjectId === "string" && req.query.subjectId
        ? req.query.subjectId
        : undefined;

    const records = await prisma.attendanceRecord.findMany({
      where: {
        session: {
          branchId: user.branchId,
          ...(user.role === "TEACHER" ? { teacherId: user.id } : {}),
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
      take: 5000,
    });

    const buffer = await buildAttendanceWorkbookBuffer(
      user.branch.name,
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
        distanceMeters: r.distanceMeters,
        markedAt: r.markedAt.toISOString(),
      })),
    );

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="attendance-report.xlsx"',
    );
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
};
