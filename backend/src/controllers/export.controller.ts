import type { RequestHandler } from "express";
import { getPrisma } from "../lib/prisma.js";
import {
  buildDailySessionReportBuffer,
  buildMonthlyMatrixReportBuffer,
} from "../services/excel.service.js";

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * GET /api/v1/exports/daily/:sessionId
 * Exports styled .xlsx daily report: Roll No, Name, Email, Status, Time, Distance.
 */
export const exportDailyReport: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const sessionId = String(req.params.sessionId);
    const prisma = getPrisma();

    const session = await prisma.attendanceSession.findFirst({
      where: {
        id: sessionId,
        branchId: user.branchId,
      },
      include: {
        subject: { select: { code: true, name: true } },
        classGroup: { select: { name: true } },
        records: {
          include: {
            student: {
              select: { fullName: true, email: true, rollNumber: true },
            },
          },
          orderBy: { student: { rollNumber: "asc" } },
        },
      },
    });

    if (!session) {
      res.status(404).json({
        success: false,
        code: "SESSION_NOT_FOUND",
        error: "Session not found in your branch",
      });
      return;
    }

    if (user.role === "TEACHER" && session.teacherId !== user.id) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        error: "You do not have access to export this session",
      });
      return;
    }

    const sessionDate = session.startedAt.toISOString().slice(0, 10);
    const buffer = await buildDailySessionReportBuffer({
      branchName: user.branch.name,
      subjectCode: session.subject.code,
      subjectName: session.subject.name,
      className: session.classGroup.name,
      sessionDate,
      rows: session.records.map((r) => ({
        rollNumber: r.student.rollNumber ?? "-",
        name: r.student.fullName,
        email: r.student.email,
        status: r.status,
        time: r.markedAt.toISOString(),
        distance:
          r.distanceMeters !== null
            ? `${Math.round(r.distanceMeters)} m`
            : r.markedBy,
      })),
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="daily-${session.subject.code}-${sessionDate}.xlsx"`,
    );
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/exports/monthly/:subjectId?month=YYYY-MM
 * Exports monthly matrix .xlsx with Excel formulas and red highlighting for <75%.
 */
export const exportMonthlyReport: RequestHandler = async (req, res, next) => {
  try {
    const user = req.user!;
    const subjectId = String(req.params.subjectId);
    const monthParam =
      typeof req.query.month === "string" && req.query.month.trim()
        ? req.query.month.trim()
        : new Date().toISOString().slice(0, 7);

    if (!MONTH_REGEX.test(monthParam)) {
      res.status(400).json({
        success: false,
        code: "INVALID_MONTH",
        error: "Query parameter 'month' must be formatted as YYYY-MM",
      });
      return;
    }

    const prisma = getPrisma();
    const subject = await prisma.subject.findFirst({
      where: {
        id: subjectId,
        branchId: user.branchId,
      },
      include: {
        classGroup: { select: { name: true } },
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

    if (user.role === "TEACHER" && subject.teacherId !== user.id) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        error: "You do not have access to export this subject",
      });
      return;
    }

    const [yearStr, monthStr] = monthParam.split("-");
    const year = Number(yearStr);
    const monthIdx = Number(monthStr) - 1;
    const startOfMonth = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0));
    const startOfNextMonth = new Date(
      Date.UTC(year, monthIdx + 1, 1, 0, 0, 0),
    );

    const [sessions, enrollments] = await Promise.all([
      prisma.attendanceSession.findMany({
        where: {
          branchId: user.branchId,
          subjectId: subject.id,
          startedAt: {
            gte: startOfMonth,
            lt: startOfNextMonth,
          },
        },
        include: {
          records: {
            select: { studentId: true, status: true },
          },
        },
        orderBy: { startedAt: "asc" },
      }),
      prisma.enrollment.findMany({
        where: {
          branchId: user.branchId,
          subjectId: subject.id,
        },
        include: {
          student: {
            select: {
              id: true,
              rollNumber: true,
              fullName: true,
              email: true,
            },
          },
        },
        orderBy: { student: { rollNumber: "asc" } },
      }),
    ]);

    const statusBySessionStudent = new Map<string, string>();
    for (const ses of sessions) {
      for (const rec of ses.records) {
        statusBySessionStudent.set(`${ses.id}:${rec.studentId}`, rec.status);
      }
    }

    const buffer = await buildMonthlyMatrixReportBuffer({
      branchName: user.branch.name,
      subjectCode: subject.code,
      subjectName: subject.name,
      className: subject.classGroup.name,
      month: monthParam,
      sessions: sessions.map((s) => ({
        id: s.id,
        dateLabel: s.startedAt.toISOString().slice(0, 10),
      })),
      students: enrollments.map((e) => ({
        id: e.student.id,
        rollNumber: e.student.rollNumber ?? "-",
        name: e.student.fullName,
        email: e.student.email,
      })),
      statusBySessionStudent,
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="monthly-${subject.code}-${monthParam}.xlsx"`,
    );
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
};
