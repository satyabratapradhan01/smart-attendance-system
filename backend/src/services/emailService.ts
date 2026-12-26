import nodemailer from "nodemailer";
import { env } from "../config/env.js";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailDispatchResult {
  delivered: boolean;
  mode: "smtp" | "logged";
}

export async function sendEmail(
  message: EmailMessage,
): Promise<EmailDispatchResult> {
  if (!env.SMTP_HOST) {
    if (env.NODE_ENV === "development") {
      console.info(
        `[DEV EMAIL PREVIEW] to=${message.to} subject="${message.subject}"\n${message.text}`,
      );
    }
    return { delivered: false, mode: "logged" };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth:
      env.SMTP_USER && env.SMTP_PASS
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });

  return { delivered: true, mode: "smtp" };
}
