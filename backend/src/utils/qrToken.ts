import { env } from "../config/env.js";
import {
  QR_GRACE_BUFFER_MS,
  QR_WINDOW_MS,
  QR_WINDOW_SECONDS,
  computeQrSignature as computeQrSignatureWithSecret,
  generateQrToken,
  getSecondsRemainingInWindow,
  getTimeWindow,
  verifyQrToken as verifyQrTokenWithSecret,
  type QrTokenPayload,
  type QrVerificationInput,
  type QrVerificationResult,
} from "../services/qr.service.js";

export {
  QR_GRACE_BUFFER_MS,
  QR_WINDOW_MS,
  QR_WINDOW_SECONDS,
  getSecondsRemainingInWindow,
  getTimeWindow,
  type QrTokenPayload,
  type QrVerificationInput,
  type QrVerificationResult,
};

export function computeQrSignature(
  sessionId: string,
  timeWindow: number,
  secret: string = env.QR_HMAC_SECRET,
): string {
  return computeQrSignatureWithSecret(sessionId, timeWindow, secret);
}

export function generateQrPayload(
  sessionId: string,
  nowMs: number = Date.now(),
  secret: string = env.QR_HMAC_SECRET,
): QrTokenPayload {
  return generateQrToken(sessionId, secret, nowMs);
}

export function verifyQrToken(
  input: QrVerificationInput,
  nowMs: number = Date.now(),
  secret: string = env.QR_HMAC_SECRET,
): QrVerificationResult {
  return verifyQrTokenWithSecret(input, secret, nowMs);
}
