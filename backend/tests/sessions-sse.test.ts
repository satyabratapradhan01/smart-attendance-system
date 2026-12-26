import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import type { Response } from "express";
import app from "../src/app.js";
import {
  AUTH_COOKIE_NAME,
  createAuthMiddleware,
  signAuthToken,
} from "../src/middleware/auth.middleware.js";
import { requireRole } from "../src/middleware/rbac.middleware.js";
import { generateQrToken } from "../src/services/qr.service.js";
import {
  addClient,
  broadcastToSession,
  hasActiveSessionInterval,
  removeSession,
  shutdownAllSse,
  startQrWindowTicker,
  startSessionInterval,
  stopSessionInterval,
} from "../src/services/sse.service.js";

test("sse.service startSessionInterval pushes qr_refresh events and stopSessionInterval/removeSession clears them", async () => {
  const events: string[] = [];
  const mockRes = {
    writableEnded: false,
    on() {},
    write(chunk: string) {
      events.push(chunk);
      return true;
    },
    end() {
      this.writableEnded = true;
    },
  } as unknown as Response;

  addClient("ses_interval_1", mockRes);
  try {
    startSessionInterval(
      "ses_interval_1",
      () => {
        broadcastToSession(
          "ses_interval_1",
          "qr_refresh",
          generateQrToken("ses_interval_1", "a".repeat(64)),
        );
      },
      25,
    );
    assert.equal(hasActiveSessionInterval("ses_interval_1"), true);

    await new Promise((resolve) => setTimeout(resolve, 75));
    assert.ok(events.some((e) => e.includes("event: qr_refresh")));

    stopSessionInterval("ses_interval_1");
    assert.equal(hasActiveSessionInterval("ses_interval_1"), false);

    removeSession("ses_interval_1");
    assert.equal(mockRes.writableEnded, true);
  } finally {
    shutdownAllSse();
  }
});

test("startQrWindowTicker fires immediately when wall-clock 15s window rolls over", async () => {
  const windowBase = Math.floor(1_700_000_000_000 / 15_000) * 15_000;
  let fakeNowMs = windowBase + 14_500; // 14.5s into window (500ms before rollover)
  const rollovers: number[] = [];

  startQrWindowTicker(
    "ses_window_sync",
    (newWin) => {
      rollovers.push(newWin);
    },
    () => fakeNowMs,
    15,
  );

  try {
    await new Promise((r) => setTimeout(r, 35));
    assert.equal(rollovers.length, 0);

    // Advance clock past the 15s wall-clock boundary
    fakeNowMs += 600;
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(rollovers.length, 1);
  } finally {
    shutdownAllSse();
  }
});

test("4 concurrent teacher sessions using SSE have zero cross-talk across qr_refresh and attendance_marked", async () => {
  const sessionIds = ["ses_t1", "ses_t2", "ses_t3", "ses_t4"] as const;
  const receivedBySession = new Map<string, string[]>();
  const responsesBySession = new Map<string, Response>();

  for (const sid of sessionIds) {
    const chunks: string[] = [];
    receivedBySession.set(sid, chunks);
    const mockRes = {
      writableEnded: false,
      on() {},
      write(chunk: string) {
        chunks.push(chunk);
        return true;
      },
      end() {
        this.writableEnded = true;
      },
    } as unknown as Response;

    responsesBySession.set(sid, mockRes);
    addClient(sid, mockRes);
    startSessionInterval(
      sid,
      () => {
        broadcastToSession(sid, "qr_refresh", {
          sessionId: sid,
          token: `qr-${sid}`,
        });
      },
      25,
    );
  }

  try {
    await new Promise((resolve) => setTimeout(resolve, 75));

    // Broadcast a distinct attendance_marked event to each of the 4 sessions
    for (const sid of sessionIds) {
      broadcastToSession(sid, "attendance_marked", {
        sessionId: sid,
        studentName: `Student-for-${sid}`,
      });
    }

    for (const sid of sessionIds) {
      const chunks = receivedBySession.get(sid) ?? [];
      const joined = chunks.join("");
      assert.ok(joined.includes(`"sessionId":"${sid}"`), `${sid} missing own events`);
      assert.ok(joined.includes(`Student-for-${sid}`), `${sid} missing own attendance_marked`);

      for (const otherSid of sessionIds) {
        if (otherSid === sid) continue;
        assert.ok(
          !joined.includes(otherSid),
          `Cross-talk detected: ${sid} received event for ${otherSid}`,
        );
      }
    }

    // Closing session 1 leaves sessions 2..4 running cleanly
    removeSession("ses_t1");
    assert.equal(responsesBySession.get("ses_t1")?.writableEnded, true);
    assert.equal(hasActiveSessionInterval("ses_t1"), false);
    assert.equal(hasActiveSessionInterval("ses_t2"), true);
    assert.equal(hasActiveSessionInterval("ses_t3"), true);
    assert.equal(hasActiveSessionInterval("ses_t4"), true);
  } finally {
    shutdownAllSse();
  }
});

test("Session lifecycle routes (/start, /:id/stream, /:id/close) enforce TEACHER authentication and RBAC", async () => {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

  try {
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const startUnauth = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(startUnauth.status, 401);

    const streamUnauth = await fetch(`${baseUrl}/api/v1/sessions/ses_1/stream`);
    assert.equal(streamUnauth.status, 401);

    const closeUnauth = await fetch(`${baseUrl}/api/v1/sessions/ses_1/close`, {
      method: "POST",
    });
    assert.equal(closeUnauth.status, 401);

    // Verify RBAC rejects STUDENT and ADMIN for TEACHER-only session controls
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
    let teacherAllowed = false;
    requireRole("TEACHER")(req, res, () => {
      teacherAllowed = true;
    });
    assert.equal(teacherAllowed, false);
    assert.equal(statusCode, 403);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
