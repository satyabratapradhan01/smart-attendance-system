import type { Request, RequestHandler, Response } from "express";
import type { UserRole } from "../generated/prisma/enums.js";
import {
  authenticate,
  createAuthMiddleware,
  type AuthLookup,
} from "./auth.middleware.js";
import { requireRole } from "./rbac.middleware.js";

export * from "./auth.middleware.js";
export * from "./rbac.middleware.js";

/**
 * Composes `authenticate` and `requireRole` into a single middleware for convenience.
 */
export function createRequireAuth(lookup?: AuthLookup) {
  const authHandler = lookup ? createAuthMiddleware(lookup) : authenticate;
  return (allowedRoles?: readonly UserRole[]): RequestHandler => {
    const roleHandler = allowedRoles ? requireRole(...allowedRoles) : null;
    return async (req: Request, res: Response, next) => {
      await authHandler(req, res, (err?: unknown) => {
        if (err) {
          next(err);
          return;
        }
        if (!roleHandler) {
          next();
          return;
        }
        roleHandler(req, res, next);
      });
    };
  };
}

export const requireAuth = createRequireAuth();
