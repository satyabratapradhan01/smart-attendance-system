import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { UserRole } from "../generated/prisma/enums.js";

/**
 * Role-based access control middleware.
 * Must run after auth.middleware (`authenticate`) so `req.user` is populated.
 */
export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        code: "UNAUTHORIZED",
        error: "Authentication required",
      });
      return;
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        error: "Insufficient permissions for this resource",
      });
      return;
    }

    next();
  };
}
