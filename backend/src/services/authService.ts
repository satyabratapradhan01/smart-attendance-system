import crypto from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import type { UserRole } from "../generated/prisma/enums.js";
import { sendEmail } from "./emailService.js";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

export class AuthServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface AuthUserSummary {
  id: string;
  branchId: string;
  email: string;
  fullName: string;
  role: UserRole;
  rollNumber: string | null;
  employeeId: string | null;
  boundDeviceId: string | null;
  isVerified: boolean;
  isActive: boolean;
  branch: {
    id: string;
    name: string;
    code: string;
    isActive: boolean;
  };
  department: { id: string; name: string; code: string } | null;
  classGroup: { id: string; name: string; semester: number } | null;
}

export interface OtpRecord {
  id: string;
  branchId: string;
  userId: string;
  email: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
}

export interface AuthServiceStore {
  findUserByEmail(email: string): Promise<AuthUserSummary | null>;
  findOtherUserWithDevice(
    branchId: string,
    deviceId: string,
    excludeUserId: string,
  ): Promise<boolean>;
  markVerifiedAndMaybeBindDevice(params: {
    userId: string;
    branchId: string;
    bindDeviceId?: string;
    now: Date;
  }): Promise<AuthUserSummary>;
  invalidateActiveOtps(userId: string, branchId: string, now: Date): Promise<void>;
  createOtpRecord(data: {
    branchId: string;
    userId: string;
    email: string;
    codeHash: string;
    expiresAt: Date;
  }): Promise<void>;
  findLatestActiveOtp(
    userId: string,
    branchId: string,
    email: string,
  ): Promise<OtpRecord | null>;
  incrementOtpAttempts(otpId: string, branchId: string): Promise<void>;
  consumeOtp(otpId: string, branchId: string, now: Date): Promise<void>;
}

const prismaAuthStore: AuthServiceStore = {
  async findUserByEmail(email: string) {
    const prisma = getPrisma();
    return prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: {
        id: true,
        branchId: true,
        email: true,
        fullName: true,
        role: true,
        rollNumber: true,
        employeeId: true,
        boundDeviceId: true,
        isVerified: true,
        isActive: true,
        branch: {
          select: { id: true, name: true, code: true, isActive: true },
        },
        department: { select: { id: true, name: true, code: true } },
        classGroup: { select: { id: true, name: true, semester: true } },
      },
    });
  },

  async findOtherUserWithDevice(branchId, deviceId, excludeUserId) {
    const prisma = getPrisma();
    const other = await prisma.user.findFirst({
      where: {
        branchId,
        boundDeviceId: deviceId,
        id: { not: excludeUserId },
        isActive: true,
      },
      select: { id: true },
    });
    return other !== null;
  },

  async markVerifiedAndMaybeBindDevice({ userId, branchId, bindDeviceId, now }) {
    const prisma = getPrisma();
    await prisma.user.updateMany({
      where: { id: userId, branchId },
      data: {
        isVerified: true,
        ...(bindDeviceId
          ? { boundDeviceId: bindDeviceId, deviceBoundAt: now }
          : {}),
      },
    });

    const updated = await prisma.user.findFirstOrThrow({
      where: { id: userId, branchId },
      select: {
        id: true,
        branchId: true,
        email: true,
        fullName: true,
        role: true,
        rollNumber: true,
        employeeId: true,
        boundDeviceId: true,
        isVerified: true,
        isActive: true,
        branch: {
          select: { id: true, name: true, code: true, isActive: true },
        },
        department: { select: { id: true, name: true, code: true } },
        classGroup: { select: { id: true, name: true, semester: true } },
      },
    });
    return updated;
  },

  async invalidateActiveOtps(userId, branchId, now) {
    const prisma = getPrisma();
    await prisma.otpCode.updateMany({
      where: {
        userId,
        branchId,
        consumedAt: null,
      },
      data: { consumedAt: now },
    });
  },

  async createOtpRecord(data) {
    const prisma = getPrisma();
    await prisma.otpCode.create({ data });
  },

  async findLatestActiveOtp(userId, branchId, email) {
    const prisma = getPrisma();
    return prisma.otpCode.findFirst({
      where: {
        userId,
        branchId,
        email: email.toLowerCase(),
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async incrementOtpAttempts(otpId, branchId) {
    const prisma = getPrisma();
    await prisma.otpCode.updateMany({
      where: { id: otpId, branchId },
      data: { attempts: { increment: 1 } },
    });
  },

  async consumeOtp(otpId, branchId, now) {
    const prisma = getPrisma();
    await prisma.otpCode.updateMany({
      where: { id: otpId, branchId, consumedAt: null },
      data: { consumedAt: now },
    });
  },
};

export function hashOtpCode(
  userId: string,
  email: string,
  otp: string,
  secret: string = env.JWT_SECRET,
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${userId}:${email.toLowerCase()}:${otp}`)
    .digest("hex");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(a) || !/^[a-f0-9]{64}$/i.test(b)) {
    return false;
  }
  return crypto.timingSafeEqual(
    Buffer.from(a.toLowerCase(), "hex"),
    Buffer.from(b.toLowerCase(), "hex"),
  );
}

export type GoogleTokenVerifier = (
  idToken: string,
) => Promise<{ email: string; emailVerified: boolean }>;

const defaultGoogleVerifier: GoogleTokenVerifier = async (idToken: string) => {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AuthServiceError(
      503,
      "GOOGLE_AUTH_NOT_CONFIGURED",
      "Google authentication is not configured on this server",
    );
  }
  const client = new OAuth2Client(env.GOOGLE_CLIENT_ID);
  const ticket = await client.verifyIdToken({
    idToken,
    audience: env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  if (!payload?.email) {
    throw new AuthServiceError(
      401,
      "INVALID_GOOGLE_TOKEN",
      "Google ID token missing verified email",
    );
  }
  return {
    email: payload.email.toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
  };
};

async function resolveDeviceBindingForLogin(
  user: AuthUserSummary,
  deviceId: string | undefined,
  store: AuthServiceStore,
): Promise<{ bindDeviceId?: string; deviceNewlyBound: boolean }> {
  // Hardware device binding applies exclusively to STUDENT accounts for anti-proxy QR scans.
  // Teachers and Admins must be able to sign in across classroom laptops and phones.
  if (user.role !== "STUDENT" || !deviceId) {
    return { deviceNewlyBound: false };
  }

  if (user.boundDeviceId === null) {
    const takenByOther = await store.findOtherUserWithDevice(
      user.branchId,
      deviceId,
      user.id,
    );
    if (takenByOther) {
      throw new AuthServiceError(
        403,
        "DEVICE_ALREADY_BOUND_TO_OTHER",
        "This device is already bound to another user account",
      );
    }
    return { bindDeviceId: deviceId, deviceNewlyBound: true };
  }

  if (user.boundDeviceId !== deviceId) {
    throw new AuthServiceError(
      403,
      "DEVICE_MISMATCH",
      "Device mismatch detected. Only an Admin can reset your bound device.",
    );
  }

  return { deviceNewlyBound: false };
}

export async function authenticateWithGoogle(
  input: { idToken: string; deviceId?: string | undefined },
  deps: {
    store?: AuthServiceStore;
    verifyGoogleToken?: GoogleTokenVerifier;
    now?: () => Date;
  } = {},
): Promise<{ user: AuthUserSummary; deviceNewlyBound: boolean }> {
  const store = deps.store ?? prismaAuthStore;
  const verifyGoogleToken = deps.verifyGoogleToken ?? defaultGoogleVerifier;
  const now = deps.now ? deps.now() : new Date();

  let googleIdentity: { email: string; emailVerified: boolean };
  try {
    googleIdentity = await verifyGoogleToken(input.idToken);
  } catch (err) {
    if (err instanceof AuthServiceError) throw err;
    throw new AuthServiceError(
      401,
      "INVALID_GOOGLE_TOKEN",
      "Invalid or expired Google ID token",
    );
  }

  if (!googleIdentity.emailVerified) {
    throw new AuthServiceError(
      401,
      "GOOGLE_EMAIL_UNVERIFIED",
      "Google account email is not verified",
    );
  }

  const user = await store.findUserByEmail(googleIdentity.email);
  if (!user || !user.isActive || !user.branch.isActive) {
    throw new AuthServiceError(
      403,
      "ACCOUNT_NOT_PROVISIONED",
      "No active institutional account found for this Google email",
    );
  }

  const binding = await resolveDeviceBindingForLogin(
    user,
    input.deviceId,
    store,
  );
  const updatedUser = await store.markVerifiedAndMaybeBindDevice({
    userId: user.id,
    branchId: user.branchId,
    ...(binding.bindDeviceId ? { bindDeviceId: binding.bindDeviceId } : {}),
    now,
  });

  return {
    user: updatedUser,
    deviceNewlyBound: binding.deviceNewlyBound,
  };
}

export async function sendLoginOtp(
  emailInput: string,
  deps: {
    store?: AuthServiceStore;
    dispatchEmail?: typeof sendEmail;
    now?: () => Date;
    generateOtp?: () => string;
  } = {},
): Promise<{ sent: boolean }> {
  const store = deps.store ?? prismaAuthStore;
  const dispatchEmail = deps.dispatchEmail ?? sendEmail;
  const now = deps.now ? deps.now() : new Date();
  const email = emailInput.toLowerCase();

  const user = await store.findUserByEmail(email);
  if (!user || !user.isActive || !user.branch.isActive) {
    // Avoid disclosing whether an email exists.
    return { sent: false };
  }

  const otp = deps.generateOtp
    ? deps.generateOtp()
    : String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtpCode(user.id, email, otp);
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await store.invalidateActiveOtps(user.id, user.branchId, now);
  await store.createOtpRecord({
    branchId: user.branchId,
    userId: user.id,
    email,
    codeHash,
    expiresAt,
  });

  await dispatchEmail({
    to: user.email,
    subject: `[${user.branch.name}] Your AttendPulse Login OTP`,
    text: `Hello ${user.fullName},\n\nYour one-time verification code is: ${otp}\n\nThis code expires in 5 minutes.\n`,
  });

  return { sent: true };
}

export async function verifyLoginOtp(
  input: {
    email: string;
    otp: string;
    deviceId?: string | undefined;
  },
  deps: {
    store?: AuthServiceStore;
    now?: () => Date;
  } = {},
): Promise<{ user: AuthUserSummary; deviceNewlyBound: boolean }> {
  const store = deps.store ?? prismaAuthStore;
  const now = deps.now ? deps.now() : new Date();
  const email = input.email.toLowerCase();

  const user = await store.findUserByEmail(email);
  if (!user || !user.isActive || !user.branch.isActive) {
    throw new AuthServiceError(401, "INVALID_OTP", "Invalid or expired OTP");
  }

  const record = await store.findLatestActiveOtp(
    user.id,
    user.branchId,
    email,
  );
  if (!record || record.consumedAt !== null) {
    throw new AuthServiceError(401, "INVALID_OTP", "Invalid or expired OTP");
  }

  if (record.expiresAt.getTime() <= now.getTime()) {
    throw new AuthServiceError(401, "OTP_EXPIRED", "OTP has expired. Request a new code.");
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    throw new AuthServiceError(
      429,
      "OTP_ATTEMPTS_EXCEEDED",
      "Too many invalid OTP attempts. Request a new code.",
    );
  }

  const expectedHash = hashOtpCode(user.id, email, input.otp);
  if (!timingSafeHexEqual(expectedHash, record.codeHash)) {
    await store.incrementOtpAttempts(record.id, user.branchId);
    throw new AuthServiceError(401, "INVALID_OTP", "Invalid or expired OTP");
  }

  const binding = await resolveDeviceBindingForLogin(
    user,
    input.deviceId,
    store,
  );

  await store.consumeOtp(record.id, user.branchId, now);
  const updatedUser = await store.markVerifiedAndMaybeBindDevice({
    userId: user.id,
    branchId: user.branchId,
    ...(binding.bindDeviceId ? { bindDeviceId: binding.bindDeviceId } : {}),
    now,
  });

  return {
    user: updatedUser,
    deviceNewlyBound: binding.deviceNewlyBound,
  };
}
