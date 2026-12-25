import type { Request, RequestHandler, Response } from "express";
import { z } from "zod";

declare global {
  namespace Express {
    interface Request {
      validatedBody?: unknown;
    }
  }
}

export function validateBody<T extends z.ZodTypeAny>(schema: T): RequestHandler {
  return (req: Request, res: Response, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        error: "Invalid request payload",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    req.validatedBody = parsed.data;
    next();
  };
}
