import { env } from "../config/env.js";
import { Prisma } from "../generated/prisma/client.js";
import type { AttendanceStatus } from "../generated/prisma/enums.js";
import { getPrisma } from "../lib/prisma.js";
import { haversineDistanceMeters } from "./geo.service.js";
import { isQrWindowFresh, verifyQrToken } from "./qr.service.js";
import { broadcastToSession } from "./sse.service.js";

export interface MarkAttendanceInput {
  sessionId: string;
  window: number;
  signature: string;
  deviceId: string;
  latitude: number;
  longitude: number;
}

export interface StudentContext {
  id: string;
  branchId: string;
  fullName: string;
  rollNumber: string | null;
  classId: string | null;
  boundDeviceId: string | null;
}

export interface SessionForMark {
  id: string;
  branchId: string;
  subjectId: string;
  classId: string;
  status: "ACTIVE" | "CLOSED";
  qrSecret?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  lateAfterMinutes: number;
  startedAt: Date;
}

export interface MarkedRecordOutput {
  id: string;
  sessionId: string;
  studentId: string;
  status: AttendanceStatus;
  markedAt: Date;
  distanceMeters: number;
}

export interface AttendanceMarkStore {
  findSessionById(sessionId: string): Promise<SessionForMark | null>;
  isStudentEnrolled(
    studentId: string,
    subjectId: string,
    sessionClassId: string,
    studentClassId: string | null,
  ): Promise<boolean>;
  findOtherStudentWithDevice(
    branchId: string,
    deviceId: string,
    excludeStudentId: string,
  ): Promise<boolean>;
  bindStudentDevice(studentId: string, deviceId: string, boundAt: Date): Promise<void>;
  createAttendanceRecord(data: {
    sessionId: string;
    studentId: string;
    status: AttendanceStatus;
    markedAt: Date;
    latitude: number;
    longitude: number;
    distanceMeters: number;
    deviceId: string;
  }): Promise<MarkedRecordOutput>;
  getSessionAttendanceSummary(sessionId: string): Promise<{
    presentCount: number;
    lateCount: number;
  }>;
}

export class AttendanceMarkError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class DuplicateAttendanceError extends Error {
  constructor() {
    super("Duplicate attendance record");
  }
}

const prismaAttendanceStore: AttendanceMarkStore = {
  async findSessionById(sessionId: string) {
    const prisma = getPrisma();
    return prisma.attendanceSession
      .findUnique({
        where: { id: sessionId },
        select: {
          id: true,
          branchId: true,
          subjectId: true,
          classId: true,
          status: true,
          qrSecret: true,
          lat: true,
          lng: true,
          radiusMeters: true,
          lateAfterMinutes: true,
          startedAt: true,
        },
      })
      .then((row) =>
        row
          ? {
              id: row.id,
              branchId: row.branchId,
              subjectId: row.subjectId,
              classId: row.classId,
              status: row.status,
              qrSecret: row.qrSecret,
              latitude: row.lat,
              longitude: row.lng,
              radiusMeters: row.radiusMeters,
              lateAfterMinutes: row.lateAfterMinutes,
              startedAt: row.startedAt,
            }
          : null,
      );
  },

  async isStudentEnrolled(
    studentId: string,
    subjectId: string,
    sessionClassId: string,
    studentClassId: string | null,
  ) {
    if (studentClassId && studentClassId === sessionClassId) {
      return true;
    }
    const prisma = getPrisma();
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_subjectId: {
          studentId,
          subjectId,
        },
      },
      select: { id: true },
    });
    return enrollment !== null;
  },

  async findOtherStudentWithDevice(
    branchId: string,
    deviceId: string,
    excludeStudentId: string,
  ) {
    const prisma = getPrisma();
    const existing = await prisma.user.findFirst({
      where: {
        branchId,
        boundDeviceId: deviceId,
        id: { not: excludeStudentId },
        isActive: true,
      },
      select: { id: true },
    });
    return existing !== null;
  },

  async bindStudentDevice(studentId: string, deviceId: string, boundAt: Date) {
    const prisma = getPrisma();
    await prisma.user.updateMany({
      where: {
        id: studentId,
        boundDeviceId: null,
      },
      data: {
        boundDeviceId: deviceId,
        deviceBoundAt: boundAt,
      },
    });
  },

  async createAttendanceRecord(data) {
    const prisma = getPrisma();
    try {
      const created = await prisma.attendanceRecord.create({
        data: {
          sessionId: data.sessionId,
          studentId: data.studentId,
          status: data.status,
          markedAt: data.markedAt,
          lat: data.latitude,
          lng: data.longitude,
          distanceMeters: data.distanceMeters,
          deviceId: data.deviceId,
          markedBy: "QR_SCAN",
        },
        select: {
          id: true,
          sessionId: true,
          studentId: true,
          status: true,
          markedAt: true,
          distanceMeters: true,
        },
      });
      return {
        ...created,
        distanceMeters: created.distanceMeters ?? data.distanceMeters,
      };
    } catch (err: unknown) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        throw new DuplicateAttendanceError();
      }
      throw err;
    }
  },

  async getSessionAttendanceSummary(sessionId: string) {
    const prisma = getPrisma();
    const [presentCount, lateCount] = await Promise.all([
      prisma.attendanceRecord.count({
        where: { sessionId, status: "PRESENT" },
      }),
      prisma.attendanceRecord.count({
        where: { sessionId, status: "LATE" },
      }),
    ]);
    return { presentCount, lateCount };
  },
};

export interface MarkAttendanceDependencies {
  store?: AttendanceMarkStore;
  now?: () => number;
  qrSecret?: string;
  onCheckedIn?: (sessionId: string, payload: unknown) => void;
}

/**
 * Executes the Zero-Proxy attendance check-in pipeline in strict security order:
 * 1. Caller already authenticated via JWT HttpOnly cookie (role === 'STUDENT').
 * 2. Verify 15-second rotating HMAC-SHA256 QR token (with 3-second grace buffer).
 * 3. Verify session status === 'ACTIVE' (and branch/enrollment match).
 * 4. Verify device binding (deviceId === student.boundDeviceId; first scan binds device).
 * 5. Verify GPS geofencing via Haversine formula (distance <= session.radiusMeters).
 * 6. Insert attendance_records guarded by @@unique([sessionId, studentId]).
 */
export async function markAttendance(
  student: StudentContext,
  input: MarkAttendanceInput,
  deps: MarkAttendanceDependencies = {},
): Promise<{
  record: MarkedRecordOutput;
  deviceNewlyBound: boolean;
}> {
  const store = deps.store ?? prismaAttendanceStore;
  const nowMs = deps.now ? deps.now() : Date.now();

  // Step 2a: Reject expired/malformed QR time windows before DB lookup
  if (
    !input.sessionId ||
    !/^[a-f0-9]{64}$/i.test(input.signature)
  ) {
    throw new AttendanceMarkError(
      401,
      "INVALID_FORMAT",
      "Invalid QR token format.",
    );
  }

  const windowCheck = isQrWindowFresh(input.window, nowMs);
  if (!windowCheck.fresh) {
    const reason = windowCheck.reason ?? "EXPIRED_QR_TOKEN";
    throw new AttendanceMarkError(
      401,
      reason,
      reason === "EXPIRED_QR_TOKEN"
        ? "QR code expired. Please scan the latest QR code on screen."
        : "Invalid QR token format.",
    );
  }

  // Fetch session to obtain per-session qrSecret, then verify HMAC before ACTIVE check
  const session = await store.findSessionById(input.sessionId);
  if (!session) {
    throw new AttendanceMarkError(
      404,
      "SESSION_NOT_FOUND",
      "Attendance session not found.",
    );
  }

  // Step 2b: Verify 15-second rotating HMAC-SHA256 signature against session.qrSecret
  const secretToVerify =
    deps.qrSecret ?? session.qrSecret ?? env.QR_HMAC_SECRET;
  const qrCheck = verifyQrToken(
    {
      sessionId: input.sessionId,
      window: input.window,
      signature: input.signature,
    },
    secretToVerify,
    nowMs,
  );
  if (!qrCheck.valid) {
    throw new AttendanceMarkError(
      401,
      qrCheck.reason ?? "INVALID_QR_TOKEN",
      "Invalid QR token signature.",
    );
  }

  // Step 3: Verify session status === 'ACTIVE'
  if (session.branchId !== student.branchId) {
    throw new AttendanceMarkError(
      403,
      "BRANCH_MISMATCH",
      "You cannot mark attendance for another branch.",
    );
  }
  if (session.status !== "ACTIVE") {
    throw new AttendanceMarkError(
      409,
      "SESSION_CLOSED",
      "This attendance session has already been closed.",
    );
  }

  const enrolled = await store.isStudentEnrolled(
    student.id,
    session.subjectId,
    session.classId,
    student.classId,
  );
  if (!enrolled) {
    throw new AttendanceMarkError(
      403,
      "NOT_ENROLLED",
      "You are not enrolled in this subject or class.",
    );
  }

  // Step 4: Verify device binding (deviceId === student.boundDeviceId)
  let deviceNewlyBound = false;
  if (student.boundDeviceId === null) {
    const deviceInUseByOther = await store.findOtherStudentWithDevice(
      student.branchId,
      input.deviceId,
      student.id,
    );
    if (deviceInUseByOther) {
      throw new AttendanceMarkError(
        403,
        "DEVICE_ALREADY_BOUND_TO_OTHER",
        "This device is already bound to another student account.",
      );
    }
    await store.bindStudentDevice(student.id, input.deviceId, new Date(nowMs));
    deviceNewlyBound = true;
  } else if (student.boundDeviceId !== input.deviceId) {
    throw new AttendanceMarkError(
      403,
      "DEVICE_MISMATCH",
      "Device mismatch detected. Only an Admin can reset your bound device.",
    );
  }

  // Step 5: Verify GPS geofencing via Haversine formula (distance <= session.radiusMeters)
  const distanceMeters = haversineDistanceMeters(
    session.latitude,
    session.longitude,
    input.latitude,
    input.longitude,
  );
  if (distanceMeters > session.radiusMeters) {
    throw new AttendanceMarkError(
      403,
      "OUTSIDE_GEOFENCE",
      `You are ${Math.round(distanceMeters)}m away from the classroom (allowed radius: ${session.radiusMeters}m).`,
    );
  }

  // Step 6: Insert attendance record guarded by @@unique([sessionId, studentId])
  const elapsedMinutes = (nowMs - session.startedAt.getTime()) / 60_000;
  const attendanceStatus: AttendanceStatus =
    elapsedMinutes > session.lateAfterMinutes ? "LATE" : "PRESENT";

  let record: MarkedRecordOutput;
  try {
    record = await store.createAttendanceRecord({
      sessionId: session.id,
      studentId: student.id,
      status: attendanceStatus,
      markedAt: new Date(nowMs),
      latitude: input.latitude,
      longitude: input.longitude,
      distanceMeters,
      deviceId: input.deviceId,
    });
  } catch (err: unknown) {
    if (err instanceof DuplicateAttendanceError) {
      throw new AttendanceMarkError(
        409,
        "DUPLICATE_ATTENDANCE",
        "Attendance has already been marked for this session.",
      );
    }
    throw err;
  }

  // Step 7: Broadcast live check-in via SSE
  const counts = await store.getSessionAttendanceSummary(session.id);
  const broadcastPayload = {
    recordId: record.id,
    studentId: student.id,
    fullName: student.fullName,
    rollNumber: student.rollNumber,
    status: record.status,
    markedAt: record.markedAt.toISOString(),
    distanceMeters: record.distanceMeters,
    presentCount: counts.presentCount,
    lateCount: counts.lateCount,
  };

  if (deps.onCheckedIn) {
    deps.onCheckedIn(session.id, broadcastPayload);
  } else {
    broadcastToSession(session.id, "attendance_marked", broadcastPayload);
  }

  return { record, deviceNewlyBound };
}
