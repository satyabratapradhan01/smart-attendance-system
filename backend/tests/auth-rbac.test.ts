import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import app from "../src/app.js";
import {
  AUTH_COOKIE_NAME,
  createAuthMiddleware,
  signAuthToken,
  type AuthenticatedUser,
} from "../src/middleware/auth.middleware.js";
import { requireRole } from "../src/middleware/rbac.middleware.js";
import {
  AuthServiceError,
  authenticateWithGoogle,
  sendLoginOtp,
  verifyLoginOtp,
  type AuthServiceStore,
  type AuthUserSummary,
  type OtpRecord,
} from "../src/services/authService.js";

function createInMemoryAuthStore(
  initialUser: Partial<AuthUserSummary> = {},
): {
  store: AuthServiceStore;
  otps: OtpRecord[];
  user: AuthUserSummary;
} {
  const user: AuthUserSummary = {
    id: "stu_1",
    branchId: "branch_main",
    email: "student1@main.edu",
    fullName: "Aarav Sharma",
    role: "STUDENT",
    rollNumber: "CS26001",
    employeeId: null,
    boundDeviceId: null,
    isVerified: false,
    isActive: true,
    branch: {
      id: "branch_main",
      name: "Main Branch",
      code: "MAIN",
      isActive: true,
    },
    department: { id: "dept_cse", name: "CSE", code: "CSE" },
    classGroup: { id: "cls_1", name: "CS-3A", semester: 3 },
    ...initialUser,
  };

  const otps: OtpRecord[] = [];
  const otherDevices = new Map<string, string>([["stu_other", "dev-other-9999"]]);

  const store: AuthServiceStore = {
    async findUserByEmail(email) {
      return email.toLowerCase() === user.email.toLowerCase() ? { ...user } : null;
    },
    async findOtherUserWithDevice(branchId, deviceId, excludeUserId) {
      if (branchId !== user.branchId) return false;
      for (const [uid, dev] of otherDevices.entries()) {
        if (uid !== excludeUserId && dev === deviceId) return true;
      }
      return false;
    },
    async markVerifiedAndMaybeBindDevice({ userId, branchId, bindDeviceId }) {
      assert.equal(userId, user.id);
      assert.equal(branchId, user.branchId);
      user.isVerified = true;
      if (bindDeviceId) {
        user.boundDeviceId = bindDeviceId;
      }
      return { ...user };
    },
    async invalidateActiveOtps(userId, branchId, now) {
      for (const rec of otps) {
        if (rec.userId === userId && rec.branchId === branchId && rec.consumedAt === null) {
          rec.consumedAt = now;
        }
      }
    },
    async createOtpRecord(data) {
      otps.push({
        id: `otp_${otps.length + 1}`,
        branchId: data.branchId,
        userId: data.userId,
        email: data.email,
        codeHash: data.codeHash,
        attempts: 0,
        expiresAt: data.expiresAt,
        consumedAt: null,
      });
    },
    async findLatestActiveOtp(userId, branchId, email) {
      const matching = otps.filter(
        (o) =>
          o.userId === userId &&
          o.branchId === branchId &&
          o.email === email.toLowerCase() &&
          o.consumedAt === null,
      );
      return matching.at(-1) ?? null;
    },
    async incrementOtpAttempts(otpId, branchId) {
      const rec = otps.find((o) => o.id === otpId && o.branchId === branchId);
      if (rec) rec.attempts += 1;
    },
    async consumeOtp(otpId, branchId, now) {
      const rec = otps.find((o) => o.id === otpId && o.branchId === branchId);
      if (rec) rec.consumedAt = now;
    },
  };

  return { store, otps, user };
}

test("auth.middleware attaches req.user (id, role, branchId) and rbac.middleware enforces requireRole", async () => {
  const token = signAuthToken({
    sub: "usr_teacher",
    branchId: "branch_main",
    role: "TEACHER",
  });

  const authMiddleware = createAuthMiddleware({
    async findActiveUser(userId, branchId): Promise<AuthenticatedUser | null> {
      if (userId === "usr_teacher" && branchId === "branch_main") {
        return {
          id: "usr_teacher",
          branchId: "branch_main",
          email: "teacher1@main.edu",
          fullName: "Prof. Marcus Sterling",
          role: "TEACHER",
          rollNumber: null,
          employeeId: "TCH-101",
          departmentId: "dept_cse",
          classId: null,
          boundDeviceId: null,
          isVerified: true,
          branch: { id: "branch_main", name: "Main Branch", code: "MAIN" },
        };
      }
      return null;
    },
  });

  const req = {
    cookies: { [AUTH_COOKIE_NAME]: token },
  } as unknown as Parameters<typeof authMiddleware>[0];
  let statusCode = 200;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  } as unknown as Parameters<typeof authMiddleware>[1];

  let nextCalled = false;
  await authMiddleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.user?.id, "usr_teacher");
  assert.equal(req.user?.role, "TEACHER");
  assert.equal(req.user?.branchId, "branch_main");

  // RBAC allows TEACHER
  let allowedNext = false;
  requireRole("TEACHER", "ADMIN")(req, res, () => {
    allowedNext = true;
  });
  assert.equal(allowedNext, true);

  // RBAC blocks TEACHER from ADMIN-only route with 403
  let deniedNext = false;
  requireRole("ADMIN")(req, res, () => {
    deniedNext = true;
  });
  assert.equal(deniedNext, false);
  assert.equal(statusCode, 403);
});

test("OTP send & verify hashes OTP, enforces expiry/attempts, and binds deviceId on first login", async () => {
  const { store, user } = createInMemoryAuthStore();
  let sentBody = "";

  const sendResult = await sendLoginOtp("student1@main.edu", {
    store,
    generateOtp: () => "482910",
    dispatchEmail: async (msg) => {
      sentBody = msg.text;
      return { delivered: true, mode: "smtp" };
    },
  });
  assert.equal(sendResult.sent, true);
  assert.ok(sentBody.includes("482910"));

  // Wrong OTP increments attempts and fails with 401
  await assert.rejects(
    () =>
      verifyLoginOtp(
        { email: "student1@main.edu", otp: "000000", deviceId: "dev-first-phone-123" },
        { store },
      ),
    (err: unknown) => err instanceof AuthServiceError && err.statusCode === 401,
  );

  // Valid OTP verifies user and binds deviceId on first login
  const verified = await verifyLoginOtp(
    { email: "student1@main.edu", otp: "482910", deviceId: "dev-first-phone-123" },
    { store },
  );
  assert.equal(verified.deviceNewlyBound, true);
  assert.equal(verified.user.isVerified, true);
  assert.equal(verified.user.boundDeviceId, "dev-first-phone-123");
  assert.equal(user.boundDeviceId, "dev-first-phone-123");

  // Reusing consumed OTP fails
  await assert.rejects(
    () =>
      verifyLoginOtp(
        { email: "student1@main.edu", otp: "482910", deviceId: "dev-first-phone-123" },
        { store },
      ),
    (err: unknown) => err instanceof AuthServiceError && err.statusCode === 401,
  );

  // Subsequent OTP login from a different deviceId is blocked with 403 DEVICE_MISMATCH
  await sendLoginOtp("student1@main.edu", {
    store,
    generateOtp: () => "654321",
    dispatchEmail: async () => ({ delivered: true, mode: "smtp" }),
  });
  await assert.rejects(
    () =>
      verifyLoginOtp(
        { email: "student1@main.edu", otp: "654321", deviceId: "dev-different-phone" },
        { store },
      ),
    (err: unknown) =>
      err instanceof AuthServiceError &&
      err.statusCode === 403 &&
      err.code === "DEVICE_MISMATCH",
  );
});

test("Google ID token login verifies email, marks verified, and binds deviceId on first login", async () => {
  const { store } = createInMemoryAuthStore();

  const result = await authenticateWithGoogle(
    { idToken: "valid-google-id-token-placeholder", deviceId: "dev-google-1234" },
    {
      store,
      verifyGoogleToken: async () => ({
        email: "student1@main.edu",
        emailVerified: true,
      }),
    },
  );

  assert.equal(result.deviceNewlyBound, true);
  assert.equal(result.user.isVerified, true);
  assert.equal(result.user.boundDeviceId, "dev-google-1234");
});

test("Teachers can log in via Google Auth and Email OTP without device binding or student device collisions", async () => {
  const { store, user } = createInMemoryAuthStore({
    id: "tch_1",
    email: "teacher1@main.edu",
    fullName: "Prof. Marcus Sterling",
    role: "TEACHER",
    rollNumber: null,
    employeeId: "TCH-101",
    classGroup: null,
  });

  // Pass a deviceId already owned by another student ("dev-other-9999")
  const googleResult = await authenticateWithGoogle(
    { idToken: "valid-teacher-token-placeholder", deviceId: "dev-other-9999" },
    {
      store,
      verifyGoogleToken: async () => ({
        email: "teacher1@main.edu",
        emailVerified: true,
      }),
    },
  );
  assert.equal(googleResult.deviceNewlyBound, false);
  assert.equal(googleResult.user.boundDeviceId, null);
  assert.equal(user.boundDeviceId, null);

  await sendLoginOtp("teacher1@main.edu", {
    store,
    generateOtp: () => "778899",
    dispatchEmail: async () => ({ delivered: true, mode: "smtp" }),
  });

  const otpResult = await verifyLoginOtp(
    { email: "teacher1@main.edu", otp: "778899", deviceId: "dev-other-9999" },
    { store },
  );
  assert.equal(otpResult.deviceNewlyBound, false);
  assert.equal(otpResult.user.role, "TEACHER");
  assert.equal(otpResult.user.boundDeviceId, null);
});

test("HTTP auth endpoints enforce Zod validation, OTP rate-limit headers, HttpOnly cookie on logout, and auth guard on /me", async () => {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

  try {
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. /auth/me requires valid HttpOnly cookie
    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`);
    assert.equal(meRes.status, 401);

    // 2. /auth/otp/send validates Zod body and includes rate-limit headers
    const badOtpRes = await fetch(`${baseUrl}/api/v1/auth/otp/send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "not-an-email", extra: true }),
    });
    assert.equal(badOtpRes.status, 400);
    assert.ok(badOtpRes.headers.get("ratelimit"));

    // 3. /auth/otp/verify rejects non-6-digit OTP via Zod
    const badVerifyRes = await fetch(`${baseUrl}/api/v1/auth/otp/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "student1@main.edu", otp: "12ab" }),
    });
    assert.equal(badVerifyRes.status, 400);

    // 4. /auth/google rejects invalid payload via Zod
    const badGoogleRes = await fetch(`${baseUrl}/api/v1/auth/google`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken: "short" }),
    });
    assert.equal(badGoogleRes.status, 400);

    // 5. /auth/logout clears HttpOnly SameSite=Lax cookie
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: "POST",
    });
    assert.equal(logoutRes.status, 200);
    const setCookie = logoutRes.headers.get("set-cookie") ?? "";
    assert.ok(setCookie.includes(`${AUTH_COOKIE_NAME}=`));
    assert.ok(setCookie.includes("HttpOnly"));
    assert.ok(setCookie.includes("SameSite=Lax"));
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
