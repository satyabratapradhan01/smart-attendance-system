import { z } from "zod";

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }
  return value;
};

const booleanStringSchema = z.preprocess(
  emptyToUndefined,
  z
    .enum(["true", "false", "1", "0"])
    .transform((val) => val === "true" || val === "1")
    .optional(),
);

const rawEnvSchema = z
  .object({
    NODE_ENV: z.preprocess(
      emptyToUndefined,
      z.enum(["development", "test", "production"]).default("development"),
    ),
    PORT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(65535).default(5000),
    ),
    CLIENT_URL: z.preprocess(
      emptyToUndefined,
      z.string().trim().url().optional(),
    ),
    TRUST_PROXY: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(0).max(10).default(0),
    ),
    JSON_BODY_LIMIT: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).default("16kb"),
    ),
    COOKIE_SECURE: booleanStringSchema,
    JWT_SECRET: z.preprocess(
      emptyToUndefined,
      z.string().min(32).optional(),
    ),
    JWT_ISSUER: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).default("qr-attendance-api"),
    ),
    JWT_AUDIENCE: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).default("qr-attendance-client"),
    ),
    MONGODB_URI: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).optional(),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === "production") {
      if (!data.CLIENT_URL) {
        ctx.addIssue({
          code: "custom",
          path: ["CLIENT_URL"],
          message: "CLIENT_URL is required in production",
        });
      }
      if (!data.JWT_SECRET) {
        ctx.addIssue({
          code: "custom",
          path: ["JWT_SECRET"],
          message: "JWT_SECRET is required in production",
        });
      }
      if (!data.MONGODB_URI) {
        ctx.addIssue({
          code: "custom",
          path: ["MONGODB_URI"],
          message: "MONGODB_URI is required in production",
        });
      }
    }
  });

export interface EnvConfig {
  readonly NODE_ENV: "development" | "test" | "production";
  readonly PORT: number;
  readonly CLIENT_URL: string;
  readonly TRUST_PROXY: number;
  readonly JSON_BODY_LIMIT: string;
  readonly COOKIE_SECURE: boolean;
  readonly JWT_SECRET: string | undefined;
  readonly JWT_ISSUER: string;
  readonly JWT_AUDIENCE: string;
  readonly MONGODB_URI: string | undefined;
}

/**
 * Parses and validates runtime environment variables without exposing secret values in errors.
 */
export function parseEnv(source: NodeJS.ProcessEnv = process.env): EnvConfig {
  const parsed = rawEnvSchema.safeParse(source);
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    const invalidKeys = Object.keys(flattened.fieldErrors);
    const summary =
      invalidKeys.length > 0
        ? `Invalid environment configuration for: ${invalidKeys.join(", ")}`
        : "Invalid environment configuration";
    throw new Error(summary);
  }

  const data = parsed.data;
  return {
    NODE_ENV: data.NODE_ENV,
    PORT: data.PORT,
    CLIENT_URL: data.CLIENT_URL ?? "http://localhost:5173",
    TRUST_PROXY: data.TRUST_PROXY,
    JSON_BODY_LIMIT: data.JSON_BODY_LIMIT,
    COOKIE_SECURE: data.COOKIE_SECURE ?? data.NODE_ENV === "production",
    JWT_SECRET: data.JWT_SECRET,
    JWT_ISSUER: data.JWT_ISSUER,
    JWT_AUDIENCE: data.JWT_AUDIENCE,
    MONGODB_URI: data.MONGODB_URI,
  };
}

export const env: EnvConfig = parseEnv();

