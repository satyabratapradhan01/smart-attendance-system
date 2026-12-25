import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import type { Response } from "express";
import app from "../src/app.js";
import {
  AUTH_COOKIE_NAME,
  createRequireAuth,
  signAuthToken,
  verifyAuthToken,
} from "../src/middleware/auth.js";
import {
  AttendanceMarkError,
  DuplicateAttendanceError,
  markAttendance,
  type AttendanceMarkStore,
  type SessionForMark,
  type StudentContext,
} from "../src/services/attendanceMarkService.js";
import { buildAttendanceWorkbookBuffer } from "../src/services/excelExportService.js";
import {
  addClient,
  broadcastToSession,
  getSessionClientCount,
  removeSession,
  shutdownAllSse,
} from "../src/services/sse.service.js";
import { haversineDistanceMeters } from "../src/services/geo.service.js";
import {
  QR_WINDOW_MS,
  generateQrToken,
  getTimeWindow,
  verifyQrToken,
} from "../src/services/qr.service.js";

const TEST_SECRET = "test-qr-hmac-secret-key-minimum-32-chars-long";

test("QR HMAC token verifies current 15s window and 3s grace buffer only", () => {
  const sessionId = "ses_123";
  const baseWindowMs = 1_700_000_000_000 - (1_700_000_000_000 % QR_WINDOW_MS);

  const generated = generateQrToken(sessionId, TEST_SECRET, baseWindowMs + 2000);
  assert.equal(generated.window, getTimeWindow(baseWindowMs));

  // Valid within same window
  const sameWindow = verifyQrToken(generated, TEST_SECRET, baseWindowMs + 14_000);
  assert.equal(sameWindow.valid, true);

  // Valid within 3-second grace buffer of next window
  const nextWindowStart = baseWindowMs + QR_WINDOW_MS;
  const inGrace = verifyQrToken(generated, TEST_SECRET, nextWindowStart + 2999);
  assert.equal(inGrace.valid, true);

  // Expired at 3001ms into next window
  const pastGrace = verifyQrToken(generated, TEST_SECRET, nextWindowStart + 3001);
  assert.equal(pastGrace.valid, false);
  assert.equal(pastGrace.reason, "EXPIRED_QR_TOKEN");

  // Tampered signature rejected
  const tampered = verifyQrToken(
    {
      ...generated,
      signature: "0".repeat(64),
    },
    TEST_SECRET,
    baseWindowMs + 2000,
  );
  assert.equal(tampered.valid, false);
  assert.equal(tampered.reason, "INVALID_SIGNATURE");
});

test("Haversine geofence calculation returns accurate meter distances", () => {
  assert.equal(haversineDistanceMeters(28.6139, 77.209, 28.6139, 77.209), 0);

  // ~0.001 degree latitude is ~111.19 meters
  const dist111 = haversineDistanceMeters(28.6139, 77.209, 28.6149, 77.209);
  assert.ok(dist111 > 105 && dist111 < 115, `Unexpected distance ${dist111}`);

  // ~0.0003 degree latitude is ~33.3 meters (inside 50m classroom radius)
  const dist33 = haversineDistanceMeters(28.6139, 77.209, 28.6142, 77.209);
  assert.ok(dist33 > 30 && dist33 < 38, `Unexpected distance ${dist33}`);
});

function createInMemoryMarkStore(
  sessionOverride: Partial<SessionForMark> = {},
): {
  store: AttendanceMarkStore;
  calls: string[];
  boundDevices: Map<string, string>;
  records: Map<string, { status: string }>;
} {
  const calls: string[] = [];
  const boundDevices = new Map<string, string>();
  const records = new Map<string, { status: string }>();

  const session: SessionForMark = {
    id: "ses_live_1",
    branchId: "branch_main",
    subjectId: "sub_cs501",
    classId: "cls_cs3a",
    status: "ACTIVE",
    qrSecret: TEST_SECRET,
    latitude: 28.6139,
    longitude: 77.209,
    radiusMeters: 50,
    lateAfterMinutes: 10,
    startedAt: new Date(1_700_000_000_000),
    ...sessionOverride,
  };

  const store: AttendanceMarkStore = {
    async findSessionById(sessionId) {
      calls.push("findSessionById");
      return sessionId === session.id ? session : null;
    },
    async isStudentEnrolled(_studentId, _subjectId, sessionClassId, studentClassId) {
      calls.push("isStudentEnrolled");
      return studentClassId === sessionClassId;
    },
    async findOtherStudentWithDevice(_branchId, deviceId, excludeStudentId) {
      calls.push("findOtherStudentWithDevice");
      for (const [uid, dev] of boundDevices.entries()) {
        if (uid !== excludeStudentId && dev === deviceId) return true;
      }
      return false;
    },
    async bindStudentDevice(studentId, deviceId) {
      calls.push("bindStudentDevice");
      boundDevices.set(studentId, deviceId);
    },
    async createAttendanceRecord(data) {
      calls.push("createAttendanceRecord");
      const key = `${data.sessionId}:${data.studentId}`;
      if (records.has(key)) {
        throw new DuplicateAttendanceError();
      }
      records.set(key, { status: data.status });
      return {
        id: "rec_1",
        sessionId: data.sessionId,
        studentId: data.studentId,
        status: data.status,
        markedAt: data.markedAt,
        distanceMeters: data.distanceMeters,
      };
    },
    async getSessionAttendanceSummary(sessionId) {
      let presentCount = 0;
      let lateCount = 0;
      for (const [key, val] of records.entries()) {
        if (key.startsWith(`${sessionId}:`)) {
          if (val.status === "PRESENT") presentCount += 1;
          if (val.status === "LATE") lateCount += 1;
        }
      }
      return { presentCount, lateCount };
    },
  };

  return { store, calls, boundDevices, records };
}

test("markAttendance enforces exact Zero-Proxy validation order and blocks proxies/duplicates", async () => {
  const nowMs = 1_700_000_005_000;
  const student: StudentContext = {
    id: "stu_1",
    branchId: "branch_main",
    fullName: "Aarav Sharma",
    rollNumber: "CS26001",
    classId: "cls_cs3a",
    boundDeviceId: null,
  };
  const validQr = generateQrToken("ses_live_1", TEST_SECRET, nowMs);

  // 1. Expired QR fails BEFORE querying session store
  const expiredCtx = createInMemoryMarkStore();
  await assert.rejects(
    () =>
      markAttendance(
        student,
        {
          sessionId: "ses_live_1",
          window: validQr.window - 2,
          signature: validQr.signature,
          deviceId: "dev-12345678",
          latitude: 28.6139,
          longitude: 77.209,
        },
        { store: expiredCtx.store, now: () => nowMs, qrSecret: TEST_SECRET },
      ),
    (err: unknown) =>
      err instanceof AttendanceMarkError && err.code === "EXPIRED_QR_TOKEN",
  );
  assert.deepEqual(expiredCtx.calls, []);

  // 2. Closed session fails with 409 before device binding or geofence
  const closedCtx = createInMemoryMarkStore({ status: "CLOSED" });
  await assert.rejects(
    () =>
      markAttendance(
        student,
        {
          sessionId: "ses_live_1",
          window: validQr.window,
          signature: validQr.signature,
          deviceId: "dev-12345678",
          latitude: 28.6139,
          longitude: 77.209,
        },
        { store: closedCtx.store, now: () => nowMs, qrSecret: TEST_SECRET },
      ),
    (err: unknown) =>
      err instanceof AttendanceMarkError &&
      err.statusCode === 409 &&
      err.code === "SESSION_CLOSED",
  );
  assert.deepEqual(closedCtx.calls, ["findSessionById"]);

  // 3. Mismatched bound device is rejected with 403 DEVICE_MISMATCH
  const mismatchCtx = createInMemoryMarkStore();
  await assert.rejects(
    () =>
      markAttendance(
        { ...student, boundDeviceId: "dev-original-phone" },
        {
          sessionId: "ses_live_1",
          window: validQr.window,
          signature: validQr.signature,
          deviceId: "dev-friend-phone",
          latitude: 28.6139,
          longitude: 77.209,
        },
        { store: mismatchCtx.store, now: () => nowMs, qrSecret: TEST_SECRET },
      ),
    (err: unknown) =>
      err instanceof AttendanceMarkError &&
      err.statusCode === 403 &&
      err.code === "DEVICE_MISMATCH",
  );

  // 4. Outside GPS geofence rejected with 403 OUTSIDE_GEOFENCE
  const geoCtx = createInMemoryMarkStore();
  await assert.rejects(
    () =>
      markAttendance(
        { ...student, boundDeviceId: "dev-12345678" },
        {
          sessionId: "ses_live_1",
          window: validQr.window,
          signature: validQr.signature,
          deviceId: "dev-12345678",
          latitude: 28.616, // >200m away
          longitude: 77.209,
        },
        { store: geoCtx.store, now: () => nowMs, qrSecret: TEST_SECRET },
      ),
    (err: unknown) =>
      err instanceof AttendanceMarkError &&
      err.statusCode === 403 &&
      err.code === "OUTSIDE_GEOFENCE",
  );

  // 5. Valid first scan binds device, inserts PRESENT, emits SSE, and blocks duplicate scan
  const okCtx = createInMemoryMarkStore();
  const sseEvents: Array<{ sessionId: string; payload: unknown }> = [];
  const firstResult = await markAttendance(
    student,
    {
      sessionId: "ses_live_1",
      window: validQr.window,
      signature: validQr.signature,
      deviceId: "dev-12345678",
      latitude: 28.614,
      longitude: 77.209,
    },
    {
      store: okCtx.store,
      now: () => nowMs,
      qrSecret: TEST_SECRET,
      onCheckedIn: (sessionId, payload) => {
        sseEvents.push({ sessionId, payload });
      },
    },
  );
  assert.equal(firstResult.deviceNewlyBound, true);
  assert.equal(firstResult.record.status, "PRESENT");
  assert.equal(sseEvents.length, 1);

  // Duplicate scan on same session rejected with 409 DUPLICATE_ATTENDANCE
  await assert.rejects(
    () =>
      markAttendance(
        { ...student, boundDeviceId: "dev-12345678" },
        {
          sessionId: "ses_live_1",
          window: validQr.window,
          signature: validQr.signature,
          deviceId: "dev-12345678",
          latitude: 28.614,
          longitude: 77.209,
        },
        { store: okCtx.store, now: () => nowMs, qrSecret: TEST_SECRET },
      ),
    (err: unknown) =>
      err instanceof AttendanceMarkError &&
      err.statusCode === 409 &&
      err.code === "DUPLICATE_ATTENDANCE",
  );

  // 6. Scan after lateAfterMinutes marks LATE
  const lateNowMs = 1_700_000_000_000 + 12 * 60 * 1000;
  const lateQr = generateQrToken("ses_live_1", TEST_SECRET, lateNowMs);
  const lateResult = await markAttendance(
    { ...student, id: "stu_2", boundDeviceId: "dev-student-2" },
    {
      sessionId: "ses_live_1",
      window: lateQr.window,
      signature: lateQr.signature,
      deviceId: "dev-student-2",
      latitude: 28.6139,
      longitude: 77.209,
    },
    {
      store: okCtx.store,
      now: () => lateNowMs,
      qrSecret: TEST_SECRET,
      onCheckedIn: () => undefined,
    },
  );
  assert.equal(lateResult.record.status, "LATE");
});

test("JWT HttpOnly auth signs, verifies, and enforces STUDENT role on POST /api/v1/attendance/mark", async () => {
  const studentToken = signAuthToken({
    sub: "stu_1",
    branchId: "branch_main",
    role: "STUDENT",
  });
  const claims = verifyAuthToken(studentToken);
  assert.equal(claims.sub, "stu_1");
  assert.equal(claims.role, "STUDENT");

  const teacherToken = signAuthToken({
    sub: "tch_1",
    branchId: "branch_main",
    role: "TEACHER",
  });

  // Verify HTTP endpoint rejects unauthenticated caller with 401
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  try {
    const port = (server.address() as AddressInfo).port;
    const unauthRes = await fetch(`http://127.0.0.1:${port}/api/v1/attendance/mark`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        deviceId: "dev-12345678",
        latitude: 28.6139,
        longitude: 77.209,
      }),
    });
    assert.equal(unauthRes.status, 401);

    // Verify createRequireAuth middleware enforces role === 'STUDENT'
    const middleware = createRequireAuth({
      async findActiveUser(userId) {
        if (userId === "tch_1") {
          return {
            id: "tch_1",
            branchId: "branch_main",
            email: "t@main.edu",
            fullName: "Prof",
            role: "TEACHER",
            rollNumber: null,
            employeeId: "TCH-1",
            departmentId: null,
            classId: null,
            boundDeviceId: null,
            isVerified: true,
            branch: { id: "branch_main", name: "Main Branch", code: "MAIN" },
          };
        }
        return null;
      },
    })(["STUDENT"]);

    let statusSet = 0;
    let nextCalled = false;
    await middleware(
      {
        cookies: { [AUTH_COOKIE_NAME]: teacherToken },
      } as unknown as Parameters<typeof middleware>[0],
      {
        status(code: number) {
          statusSet = code;
          return this;
        },
        json() {
          return this;
        },
      } as unknown as Parameters<typeof middleware>[1],
      () => {
        nextCalled = true;
      },
    );
    assert.equal(statusSet, 403);
    assert.equal(nextCalled, false);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});

test("SSE service isolates broadcasts per sessionId and cleans up on close/removeSession", () => {
  const chunksA: string[] = [];
  const chunksB: string[] = [];
  const closeListenersA: Array<() => void> = [];
  const closeListenersB: Array<() => void> = [];

  const mockResA = {
    writableEnded: false,
    on(event: string, cb: () => void) {
      if (event === "close") closeListenersA.push(cb);
    },
    write(chunk: string) {
      chunksA.push(chunk);
      return true;
    },
    end() {
      this.writableEnded = true;
    },
  } as unknown as Response;

  const mockResB = {
    writableEnded: false,
    on(event: string, cb: () => void) {
      if (event === "close") closeListenersB.push(cb);
    },
    write(chunk: string) {
      chunksB.push(chunk);
      return true;
    },
    end() {
      this.writableEnded = true;
    },
  } as unknown as Response;

  addClient("ses_A", mockResA);
  addClient("ses_B", mockResB);

  try {
    broadcastToSession("ses_A", "attendance_marked", { studentId: "stu_1" });
    assert.ok(chunksA.some((c) => c.includes("attendance_marked") && c.includes("stu_1")));
    assert.ok(!chunksB.some((c) => c.includes("stu_1")));

    // res.on('close') removes only that client
    closeListenersA.forEach((cb) => cb());
    assert.equal(getSessionClientCount("ses_A"), 0);
    assert.equal(getSessionClientCount("ses_B"), 1);

    // removeSession clears remaining clients and ends responses
    removeSession("ses_B");
    assert.equal(getSessionClientCount("ses_B"), 0);
    assert.equal(mockResB.writableEnded, true);
  } finally {
    shutdownAllSse();
  }
});

test("ExcelJS export creates a valid xlsx workbook buffer", async () => {
  const buf = await buildAttendanceWorkbookBuffer("Main Branch", [
    {
      date: "2026-12-26",
      subjectCode: "CS501",
      subjectName: "Distributed Systems",
      className: "CS-3A",
      teacherName: "Prof. Marcus Sterling",
      rollNumber: "CS26001",
      studentName: "Aarav Sharma",
      status: "PRESENT",
      markedBy: "QR_SCAN",
      distanceMeters: 12.4,
      markedAt: "2026-12-26T09:05:00.000Z",
    },
  ]);

  assert.ok(Buffer.isBuffer(buf));
  assert.ok(buf.length > 1000);
  // XLSX files are ZIP archives starting with PK\x03\x04
  assert.equal(buf.subarray(0, 2).toString("utf8"), "PK");
});
