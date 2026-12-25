import bcrypt from "bcryptjs";
import type { RequestHandler } from "express";
import { z } from "zod";
import { getPrisma } from "../lib/prisma.js";
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from "../middleware/auth.middleware.js";
import {
  authenticateWithGoogle,
  AuthServiceError,
  sendLoginOtp,
  verifyLoginOtp,
  type AuthUserSummary,
} from "../services/authService.js";

export const loginSchema = z
  .object({
    email: z.string().trim().email().max(255),
    password: z.string().min(6).max(128),
  })
  .strict();

export const googleAuthSchema = z
  .object({
    idToken: z.string().trim().min(20).max(4096),
    deviceId: z.string().trim().min(8).max(128).optional(),
  })
  .strict();

export const otpSendSchema = z
  .object({
    email: z.string().trim().email().max(255),
  })
  .strict();

export const otpVerifySchema = z
  .object({
    email: z.string().trim().email().max(255),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "OTP must be a 6-digit code"),
    deviceId: z.string().trim().min(8).max(128).optional(),
  })
  .strict();

function serializeAuthUser(user: AuthUserSummary) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    rollNumber: user.rollNumber,
    employeeId: user.employeeId,
    boundDeviceId: user.boundDeviceId,
    isVerified: user.isVerified,
    branch: {
      id: user.branch.id,
      name: user.branch.name,
      code: user.branch.code,
    },
    department: user.department,
    classRoom: user.classGroup,
  };
}

export const login: RequestHandler = async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody as z.infer<
      typeof loginSchema
    >;
    const prisma = getPrisma();

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        branch: {
          select: { id: true, name: true, code: true, isActive: true },
        },
        department: { select: { id: true, name: true, code: true } },
        classGroup: { select: { id: true, name: true, semester: true } },
      },
    });

    if (!user || !user.isActive || !user.branch.isActive) {
      res.status(401).json({
        success: false,
        code: "INVALID_CREDENTIALS",
        error: "Invalid email or password",
      });
      return;
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      res.status(401).json({
        success: false,
        code: "INVALID_CREDENTIALS",
        error: "Invalid email or password",
      });
      return;
    }

    const token = signAuthToken({
      sub: user.id,
      branchId: user.branchId,
      role: user.role,
    });

    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      user: serializeAuthUser(user),
    });
  } catch (err) {
    next(err);
  }
};

export const googleLogin: RequestHandler = async (req, res, next) => {
  try {
    const body = req.validatedBody as z.infer<typeof googleAuthSchema>;
    const result = await authenticateWithGoogle({
      idToken: body.idToken,
      deviceId: body.deviceId,
    });

    const token = signAuthToken({
      sub: result.user.id,
      branchId: result.user.branchId,
      role: result.user.role,
    });
    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      deviceNewlyBound: result.deviceNewlyBound,
      user: serializeAuthUser(result.user),
    });
  } catch (err) {
    if (err instanceof AuthServiceError) {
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

export const sendOtp: RequestHandler = async (req, res, next) => {
  try {
    const { email } = req.validatedBody as z.infer<typeof otpSendSchema>;
    await sendLoginOtp(email);

    res.status(200).json({
      success: true,
      message: "If an account exists for that email, a 6-digit OTP has been sent.",
    });
  } catch (err) {
    next(err);
  }
};

export const verifyOtp: RequestHandler = async (req, res, next) => {
  try {
    const body = req.validatedBody as z.infer<typeof otpVerifySchema>;
    const result = await verifyLoginOtp({
      email: body.email,
      otp: body.otp,
      deviceId: body.deviceId,
    });

    const token = signAuthToken({
      sub: result.user.id,
      branchId: result.user.branchId,
      role: result.user.role,
    });
    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      deviceNewlyBound: result.deviceNewlyBound,
      user: serializeAuthUser(result.user),
    });
  } catch (err) {
    if (err instanceof AuthServiceError) {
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

export const logout: RequestHandler = (_req, res) => {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

export const getCurrentUser: RequestHandler = async (req, res, next) => {
  try {
    const authUser = req.user!;
    const prisma = getPrisma();

    const [unreadNotifications, details] = await Promise.all([
      prisma.notification.count({
        where: {
          userId: authUser.id,
          branchId: authUser.branchId,
          isRead: false,
        },
      }),
      prisma.user.findFirst({
        where: { id: authUser.id, branchId: authUser.branchId },
        select: {
          department: { select: { id: true, name: true, code: true } },
          classGroup: { select: { id: true, name: true, semester: true } },
          deviceBoundAt: true,
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      user: {
        id: authUser.id,
        email: authUser.email,
        fullName: authUser.fullName,
        role: authUser.role,
        rollNumber: authUser.rollNumber,
        employeeId: authUser.employeeId,
        boundDeviceId: authUser.boundDeviceId,
        isVerified: authUser.isVerified,
        deviceBoundAt: details?.deviceBoundAt ?? null,
        branch: authUser.branch,
        department: details?.department ?? null,
        classRoom: details?.classGroup ?? null,
      },
      unreadNotifications,
    });
  } catch (err) {
    next(err);
  }
};
