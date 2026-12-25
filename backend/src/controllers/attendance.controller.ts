import type { RequestHandler } from "express";
import { z } from "zod";
import type { AttendanceStatus } from "../generated/prisma/enums.js";
import { getPrisma } from "../lib/prisma.js";
import {
  AttendanceMarkError,
  markAttendance,
} from "../services/attendanceMarkService.js";
import { broadcastToSession } from "../services/sse.service.js";

export const markAttendanceSchema = z
  .object({
    qrToken: z.string().trim().min(10).max(512).optional(),
    sessionId: z.string().trim().min(1).max(64).optional(),
    window: z.number().int().nonnegative().optional(),
    signature: z.string().trim().length(64).optional(),
    deviceId: z.string().trim().min(8).max(128),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })
  .strict();

export const overrideRecordSchema = z
  .object({
    status: z.enum(["PRESENT", "LATE", "ABSENT", "EXCUSED"]),
    overrideReason: z.string().trim().min(3).max(240),
  })
  .strict();

function extractQrFields(
  body: z.infer<typeof markAttendanceSchema>,
): { sessionId: string; window: number; signature: string } | null {
  if (body.qrToken) {
    try {
      const parsed = JSON.parse(body.qrToken) as Record<string, unknown>;
      if (
        typeof parsed.s === "string" &&
        typeof parsed.w === "number" &&
        Number.isSafeInteger(parsed.w) &&
        typeof parsed.t === "string"
      ) {
        return {
          sessionId: parsed.s,
          window: parsed.w,
          signature: parsed.t,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  if (body.sessionId && body.window !== undefined && body.signature) {
    return {
      sessionId: body.sessionId,
      window: body.window,
      signature: body.signature,
    };
  }

  return null;
}

async function computeStudentAttendanceSummary(student: {
  id: string;
  branchId: string;
  boundDeviceId: string | null;
}) {
  const prisma = getPrisma();

  const enrollments = await prisma.enrollment.findMany({
    where: {
      studentId: student.id,
      branchId: student.branchId,
    },
    include: {
      subject: {
        include: {
          teacher: { select: { id: true, fullName: true } },
          classGroup: { select: { id: true, name: true } },
        },
      },
    },
  });

  const subjectIds = enrollments.map((e) => e.subjectId);

  const [sessions, records] = await Promise.all([
    prisma.attendanceSession.findMany({
      where: {
        branchId: student.branchId,
        subjectId: { in: subjectIds },
      },
      orderBy: { startedAt: "desc" },
      select: {
        id: true,
        subjectId: true,
        title: true,
        status: true,
        startedAt: true,
        closedAt: true,
      },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        studentId: student.id,
        session: {
          branchId: student.branchId,
          subjectId: { in: subjectIds },
        },
      },
      include: {
        session: {
          select: {
            id: true,
            subjectId: true,
            title: true,
            startedAt: true,
            subject: { select: { code: true, name: true } },
          },
        },
      },
      orderBy: { markedAt: "desc" },
    }),
  ]);

  const recordBySessionId = new Map(records.map((r) => [r.sessionId, r]));

  const subjectStats = enrollments.map((enrollment) => {
    const subSessions = sessions.filter(
      (s) => s.subjectId === enrollment.subjectId,
    );
    let present = 0;
    let late = 0;
    let absent = 0;
    let excused = 0;

    for (const ses of subSessions) {
      const rec = recordBySessionId.get(ses.id);
      if (rec?.status === "PRESENT") {
        present += 1;
      } else if (rec?.status === "LATE") {
        late += 1;
      } else if (rec?.status === "EXCUSED") {
        excused += 1;
      } else if (ses.status === "CLOSED") {
        absent += 1;
      }
    }

    const totalConducted = subSessions.filter(
      (s) => s.status === "CLOSED" || recordBySessionId.has(s.id),
    ).length;
    const attended = present + late;
    const percentage =
      totalConducted === 0
        ? 100
        : Math.round((attended / totalConducted) * 100);

    return {
      subjectId: enrollment.subject.id,
      code: enrollment.subject.code,
      name: enrollment.subject.name,
      teacherName: enrollment.subject.teacher.fullName,
      className: enrollment.subject.classGroup.name,
      totalConducted,
      present,
      late,
      absent,
      excused,
      attended,
      percentage,
      belowThreshold: totalConducted > 0 && percentage < 75,
    };
  });

  const totalConductedAll = subjectStats.reduce(
    (acc, s) => acc + s.totalConducted,
    0,
  );
  const totalAttendedAll = subjectStats.reduce(
    (acc, s) => acc + s.attended,
    0,
  );
  const overallPercentage =
    totalConductedAll === 0
      ? 100
      : Math.round((totalAttendedAll / totalConductedAll) * 100);

  const recentRecords = records.slice(0, 15).map((r) => ({
    id: r.id,
    sessionId: r.sessionId,
    subjectCode: r.session.subject.code,
    subjectName: r.session.subject.name,
    sessionTitle: r.session.title,
    status: r.status,
    markedAt: r.markedAt.toISOString(),
    distanceMeters: r.distanceMeters,
    markedBy: r.markedBy,
    overrideReason: r.overrideReason,
  }));

  return {
    summary: {
      overallPercentage,
      totalConducted: totalConductedAll,
      totalAttended: totalAttendedAll,
      belowThresholdCount: subjectStats.filter((s) => s.belowThreshold).length,
      deviceBound: Boolean(student.boundDeviceId),
      boundDevicePreview: student.boundDeviceId
        ? `${student.boundDeviceId.slice(0, 8)}...`
        : null,
    },
    subjects: subjectStats,
    recentRecords,
  };
}

export const markStudentAttendance: RequestHandler = async (req, res, next) => {
  try {
    const student = req.user!;
    const body = req.validatedBody as z.infer<typeof markAttendanceSchema>;
    const qr = extractQrFields(body);

    if (!qr) {
      res.status(400).json({
        success: false,
        code: "INVALID_QR_FORMAT",
        error: "Invalid QR code payload format",
      });
      return;
    }

    const result = await markAttendance(
      {
        id: student.id,
        branchId: student.branchId,
        fullName: student.fullName,
        rollNumber: student.rollNumber,
        classId: student.classId,
        boundDeviceId: student.boundDeviceId,
      },
      {
        sessionId: qr.sessionId,
        window: qr.window,
        signature: qr.signature,
        deviceId: body.deviceId,
        latitude: body.latitude,
        longitude: body.longitude,
      },
    );

    res.status(201).json({
      success: true,
      message: `Attendance marked as ${result.record.status}`,
      deviceNewlyBound: result.deviceNewlyBound,
      record: {
        id: result.record.id,
        sessionId: result.record.sessionId,
        status: result.record.status,
        markedAt: result.record.markedAt.toISOString(),
        distanceMeters: result.record.distanceMeters,
      },
    });
  } catch (err) {
    if (err instanceof AttendanceMarkError) {
      res.status(err.statusCode).json({
        success: false,
        code: err.code,
        error: err.message,
      });
      return;
    }
    next(err);
  }
};

export const overrideAttendanceRecord: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const user = req.user!;
    const recordId = String(req.params.recordId);
    const body = req.validatedBody as z.infer<typeof overrideRecordSchema>;
    const prisma = getPrisma();

    const existing = await prisma.attendanceRecord.findFirst({
      where: {
        id: recordId,
        session: { branchId: user.branchId },
      },
      include: {
        student: {
          select: { id: true, fullName: true, rollNumber: true },
        },
        session: {
          select: { id: true, teacherId: true, status: true },
        },
      },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        code: "RECORD_NOT_FOUND",
        error: "Attendance record not found in your branch",
      });
      return;
    }

    if (user.role === "TEACHER" && existing.session.teacherId !== user.id) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        error: "You can only override records for sessions you teach",
      });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.attendanceRecord.update({
        where: { id: existing.id },
        data: {
          status: body.status,
          markedBy: "TEACHER_OVERRIDE",
          overrideReason: body.overrideReason,
        },
      });

      await tx.auditLog.create({
        data: {
          branchId: user.branchId,
          actorId: user.id,
          action: "ATTENDANCE_OVERRIDE",
          targetId: rec.id,
          metadata: {
            sessionId: existing.sessionId,
            studentId: existing.studentId,
            previousStatus: existing.status,
            newStatus: body.status,
            overrideReason: body.overrideReason,
          },
        },
      });

      return rec;
    });

    if (existing.session.status === "ACTIVE") {
      const [presentCount, lateCount] = await Promise.all([
        prisma.attendanceRecord.count({
          where: {
            sessionId: existing.sessionId,
            session: { branchId: user.branchId },
            status: "PRESENT",
          },
        }),
        prisma.attendanceRecord.count({
          where: {
            sessionId: existing.sessionId,
            session: { branchId: user.branchId },
            status: "LATE",
          },
        }),
      ]);

      broadcastToSession(existing.sessionId, "attendance_marked", {
        recordId: updated.id,
        studentId: existing.student.id,
        fullName: existing.student.fullName,
        rollNumber: existing.student.rollNumber,
        status: updated.status,
        markedAt: updated.markedAt.toISOString(),
        distanceMeters: updated.distanceMeters,
        markedBy: updated.markedBy,
        overrideReason: updated.overrideReason,
        presentCount,
        lateCount,
      });
    }

    res.status(200).json({
      success: true,
      record: updated,
    });
  } catch (err) {
    next(err);
  }
};

export const getMySummary: RequestHandler = async (req, res, next) => {
  try {
    const student = req.user!;
    const data = await computeStudentAttendanceSummary(student);
    res.status(200).json({
      success: true,
      summary: data.summary,
      subjects: data.subjects,
    });
  } catch (err) {
    next(err);
  }
};

export const getMyHistory: RequestHandler = async (req, res, next) => {
  try {
    const student = req.user!;
    const prisma = getPrisma();

    const subjectId =
      typeof req.query.subjectId === "string" && req.query.subjectId
        ? req.query.subjectId
        : undefined;
    const statusParam =
      typeof req.query.status === "string" &&
      (req.query.status === "PRESENT" ||
        req.query.status === "LATE" ||
        req.query.status === "ABSENT" ||
        req.query.status === "EXCUSED")
        ? (req.query.status as AttendanceStatus)
        : undefined;
    const rawLimit = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200)
      : 50;

    const records = await prisma.attendanceRecord.findMany({
      where: {
        studentId: student.id,
        ...(statusParam ? { status: statusParam } : {}),
        session: {
          branchId: student.branchId,
          ...(subjectId ? { subjectId } : {}),
        },
      },
      include: {
        session: {
          select: {
            id: true,
            title: true,
            startedAt: true,
            subject: { select: { id: true, code: true, name: true } },
            classGroup: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { markedAt: "desc" },
      take: limit,
    });

    res.status(200).json({
      success: true,
      records: records.map((r) => ({
        id: r.id,
        sessionId: r.sessionId,
        subjectId: r.session.subject.id,
        subjectCode: r.session.subject.code,
        subjectName: r.session.subject.name,
        className: r.session.classGroup.name,
        sessionTitle: r.session.title,
        sessionDate: r.session.startedAt.toISOString(),
        status: r.status,
        markedAt: r.markedAt.toISOString(),
        distanceMeters: r.distanceMeters,
        markedBy: r.markedBy,
        overrideReason: r.overrideReason,
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const getStudentDashboard: RequestHandler = async (req, res, next) => {
  try {
    const student = req.user!;
    const data = await computeStudentAttendanceSummary(student);
    res.status(200).json({
      success: true,
      ...data,
    });
  } catch (err) {
    next(err);
  }
};
