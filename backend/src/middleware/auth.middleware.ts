import jwt, { type SignOptions } from "jsonwebtoken";
import type { Request, RequestHandler, Response } from "express";
import { env } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import type { UserRole } from "../generated/prisma/enums.js";

export const AUTH_COOKIE_NAME = "access_token";

export interface AuthClaims {
  sub: string;
  branchId: string;
  role: UserRole;
}

export interface AuthenticatedUser {
  id: string;
  branchId: string;
  email: string;
  fullName: string;
  role: UserRole;
  rollNumber: string | null;
  employeeId: string | null;
  departmentId: string | null;
  classId: string | null;
  boundDeviceId: string | null;
  isVerified: boolean;
  branch: {
    id: string;
    name: string;
    code: string;
  };
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function signAuthToken(
  claims: AuthClaims,
  expiresIn: SignOptions["expiresIn"] = env.JWT_EXPIRES_IN as Exclude<
    SignOptions["expiresIn"],
    undefined
  >,
): string {
  const options: SignOptions = {
    algorithm: "HS256",
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn,
  };

  return jwt.sign(
    {
      sub: claims.sub,
      branchId: claims.branchId,
      role: claims.role,
    },
    env.JWT_SECRET,
    options,
  );
}

export function verifyAuthToken(token: string): AuthClaims {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  if (!decoded || typeof decoded !== "object") {
    throw new Error("Invalid token payload");
  }

  const record = decoded as Record<string, unknown>;
  if (
    typeof record.sub !== "string" ||
    !record.sub ||
    typeof record.branchId !== "string" ||
    !record.branchId ||
    (record.role !== "ADMIN" &&
      record.role !== "TEACHER" &&
      record.role !== "STUDENT") ||
    !Number.isSafeInteger(record.iat) ||
    !Number.isSafeInteger(record.exp) ||
    (record.exp as number) <= (record.iat as number)
  ) {
    throw new Error("Invalid token claims");
  }

  return {
    sub: record.sub,
    branchId: record.branchId,
    role: record.role,
  };
}

export function setAuthCookie(
  res: Response,
  token: string,
  maxAgeMs: number = 8 * 60 * 60 * 1000,
): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeMs,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/",
  });
}

export interface AuthLookup {
  findActiveUser(userId: string, branchId: string): Promise<AuthenticatedUser | null>;
}

const defaultAuthLookup: AuthLookup = {
  async findActiveUser(
    userId: string,
    branchId: string,
  ): Promise<AuthenticatedUser | null> {
    const prisma = getPrisma();
    const user = await prisma.user.findFirst({
      where: {
        id: userId,
        branchId,
        isActive: true,
      },
      select: {
        id: true,
        branchId: true,
        email: true,
        fullName: true,
        role: true,
        rollNumber: true,
        employeeId: true,
        departmentId: true,
        classId: true,
        boundDeviceId: true,
        isVerified: true,
        isActive: true,
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            isActive: true,
          },
        },
      },
    });

    if (!user || !user.isActive || !user.branch.isActive) {
      return null;
    }

    return {
      id: user.id,
      branchId: user.branchId,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      rollNumber: user.rollNumber,
      employeeId: user.employeeId,
      departmentId: user.departmentId,
      classId: user.classId,
      boundDeviceId: user.boundDeviceId,
      isVerified: user.isVerified,
      branch: {
        id: user.branch.id,
        name: user.branch.name,
        code: user.branch.code,
      },
    };
  },
};

/**
 * Verifies the JWT stored in the HttpOnly cookie and attaches req.user
 * (including id, role, branchId).
 */
export function createAuthMiddleware(
  lookup: AuthLookup = defaultAuthLookup,
): RequestHandler {
  return async (req: Request, res: Response, next) => {
    const token =
      typeof req.cookies?.[AUTH_COOKIE_NAME] === "string"
        ? req.cookies[AUTH_COOKIE_NAME]
        : null;

    if (!token) {
      res.status(401).json({
        success: false,
        code: "UNAUTHORIZED",
        error: "Authentication required",
      });
      return;
    }

    let claims: AuthClaims;
    try {
      claims = verifyAuthToken(token);
    } catch {
      res.status(401).json({
        success: false,
        code: "INVALID_TOKEN",
        error: "Invalid or expired session",
      });
      return;
    }

    try {
      const user = await lookup.findActiveUser(claims.sub, claims.branchId);
      if (!user || user.branchId !== claims.branchId || user.role !== claims.role) {
        res.status(401).json({
          success: false,
          code: "UNAUTHORIZED",
          error: "User session is no longer valid",
        });
        return;
      }

      req.user = user;
      next();
    } catch {
      res.status(500).json({
        success: false,
        error: "Authentication verification failed",
      });
    }
  };
}

export const authenticate = createAuthMiddleware();
