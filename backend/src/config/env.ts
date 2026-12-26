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

const originListSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .transform((raw) =>
      raw
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    )
    .pipe(z.array(z.string().url()).min(1))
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
    CLIENT_URL: originListSchema,
    CLIENT_URLS: originListSchema,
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
    JWT_EXPIRES_IN: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).default("8h"),
    ),
    JWT_ISSUER: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).default("qr-attendance-api"),
    ),
    JWT_AUDIENCE: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).default("qr-attendance-client"),
    ),
    QR_HMAC_SECRET: z.preprocess(
      emptyToUndefined,
      z.string().min(32).optional(),
    ),
    DATABASE_URL: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).optional(),
    ),
    MAX_ACTIVE_SESSIONS_PER_BRANCH: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(100).default(4),
    ),
    SMTP_HOST: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    SMTP_PORT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(65535).default(587),
    ),
    SMTP_USER: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    SMTP_PASS: z.preprocess(emptyToUndefined, z.string().optional()),
    SMTP_FROM: z.preprocess(
      emptyToUndefined,
      z.string().trim().optional(),
    ),
    EMAIL: z.preprocess(emptyToUndefined, z.string().trim().email().optional()),
    EMAIL_PASS: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    GOOGLE_CLIENT_ID: z.preprocess(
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
      if (!data.QR_HMAC_SECRET) {
        ctx.addIssue({
          code: "custom",
          path: ["QR_HMAC_SECRET"],
          message: "QR_HMAC_SECRET is required in production",
        });
      }
      if (!data.DATABASE_URL) {
        ctx.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message: "DATABASE_URL is required in production",
        });
      }
    }
  });

export interface EnvConfig {
  readonly NODE_ENV: "development" | "test" | "production";
  readonly PORT: number;
  readonly CLIENT_URL: string;
  readonly ALLOWED_ORIGINS: readonly string[];
  readonly TRUST_PROXY: number;
  readonly JSON_BODY_LIMIT: string;
  readonly COOKIE_SECURE: boolean;
  readonly JWT_SECRET: string;
  readonly JWT_EXPIRES_IN: string;
  readonly JWT_ISSUER: string;
  readonly JWT_AUDIENCE: string;
  readonly QR_HMAC_SECRET: string;
  readonly DATABASE_URL: string | undefined;
  readonly MAX_ACTIVE_SESSIONS_PER_BRANCH: number;
  readonly SMTP_HOST: string | undefined;
  readonly SMTP_PORT: number;
  readonly SMTP_USER: string | undefined;
  readonly SMTP_PASS: string | undefined;
  readonly SMTP_FROM: string;
  readonly GOOGLE_CLIENT_ID: string | undefined;
}

const DEV_JWT_FALLBACK = "dev-only-jwt-secret-key-at-least-32-chars";
const DEV_QR_FALLBACK = "dev-only-qr-hmac-secret-at-least-32-chars";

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
  const primaryOrigins = data.CLIENT_URL ?? ["http://localhost:5173"];
  const extraOrigins = data.CLIENT_URLS ?? [];
  const allowedOrigins = Array.from(
    new Set([...primaryOrigins, ...extraOrigins]),
  );

  const hasGmailCreds = Boolean(data.EMAIL && data.EMAIL_PASS);
  const smtpHost = data.SMTP_HOST ?? (hasGmailCreds ? "smtp.gmail.com" : undefined);
  const smtpUser = data.SMTP_USER ?? (hasGmailCreds ? data.EMAIL : undefined);
  const smtpPass = data.SMTP_PASS ?? (hasGmailCreds ? data.EMAIL_PASS : undefined);
  const smtpFrom =
    data.SMTP_FROM ?? (hasGmailCreds && data.EMAIL ? data.EMAIL : "no-reply@smartattendance.local");

  return {
    NODE_ENV: data.NODE_ENV,
    PORT: data.PORT,
    CLIENT_URL: allowedOrigins[0]!,
    ALLOWED_ORIGINS: allowedOrigins,
    TRUST_PROXY: data.TRUST_PROXY,
    JSON_BODY_LIMIT: data.JSON_BODY_LIMIT,
    COOKIE_SECURE: data.COOKIE_SECURE ?? data.NODE_ENV === "production",
    JWT_SECRET: data.JWT_SECRET ?? DEV_JWT_FALLBACK,
    JWT_EXPIRES_IN: data.JWT_EXPIRES_IN,
    JWT_ISSUER: data.JWT_ISSUER,
    JWT_AUDIENCE: data.JWT_AUDIENCE,
    QR_HMAC_SECRET: data.QR_HMAC_SECRET ?? DEV_QR_FALLBACK,
    DATABASE_URL: data.DATABASE_URL,
    MAX_ACTIVE_SESSIONS_PER_BRANCH: data.MAX_ACTIVE_SESSIONS_PER_BRANCH,
    SMTP_HOST: smtpHost,
    SMTP_PORT: data.SMTP_PORT,
    SMTP_USER: smtpUser,
    SMTP_PASS: smtpPass,
    SMTP_FROM: smtpFrom,
    GOOGLE_CLIENT_ID: data.GOOGLE_CLIENT_ID,
  };
}

export const env: EnvConfig = parseEnv();
