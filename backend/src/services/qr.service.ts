import crypto from "node:crypto";

export const QR_WINDOW_SECONDS = 15;
export const QR_WINDOW_MS = QR_WINDOW_SECONDS * 1000;
export const QR_GRACE_BUFFER_MS = 3000;

export interface QrTokenPayload {
  sessionId: string;
  window: number;
  signature: string;
  expiresInSeconds: number;
  qrString: string;
}

export interface QrVerificationInput {
  sessionId: string;
  window: number;
  signature: string;
}

export interface QrVerificationResult {
  valid: boolean;
  reason?: "INVALID_FORMAT" | "EXPIRED_QR_TOKEN" | "INVALID_SIGNATURE";
}

export function getTimeWindow(nowMs: number = Date.now()): number {
  return Math.floor(nowMs / QR_WINDOW_MS);
}

export function getSecondsRemainingInWindow(nowMs: number = Date.now()): number {
  const elapsedSeconds = Math.floor((nowMs % QR_WINDOW_MS) / 1000);
  return Math.max(1, QR_WINDOW_SECONDS - elapsedSeconds);
}

export function computeQrSignature(
  sessionId: string,
  timeWindow: number,
  qrSecret: string,
): string {
  return crypto
    .createHmac("sha256", qrSecret)
    .update(`${sessionId}:${timeWindow}`)
    .digest("hex");
}

export function generateQrToken(
  sessionId: string,
  qrSecret: string,
  nowMs: number = Date.now(),
): QrTokenPayload {
  const window = getTimeWindow(nowMs);
  const signature = computeQrSignature(sessionId, window, qrSecret);
  const expiresInSeconds = getSecondsRemainingInWindow(nowMs);
  const qrString = JSON.stringify({
    s: sessionId,
    w: window,
    t: signature,
  });

  return {
    sessionId,
    window,
    signature,
    expiresInSeconds,
    qrString,
  };
}

export function isQrWindowFresh(
  window: number,
  nowMs: number = Date.now(),
): { fresh: boolean; reason?: "INVALID_FORMAT" | "EXPIRED_QR_TOKEN" } {
  if (!Number.isSafeInteger(window) || window < 0) {
    return { fresh: false, reason: "INVALID_FORMAT" };
  }

  const currentWindow = getTimeWindow(nowMs);
  const elapsedInWindowMs = nowMs % QR_WINDOW_MS;

  const isCurrentWindow = window === currentWindow;
  const isGraceWindow =
    window === currentWindow - 1 && elapsedInWindowMs <= QR_GRACE_BUFFER_MS;

  if (!isCurrentWindow && !isGraceWindow) {
    return { fresh: false, reason: "EXPIRED_QR_TOKEN" };
  }

  return { fresh: true };
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(a) || !/^[a-f0-9]{64}$/i.test(b)) {
    return false;
  }
  const bufA = Buffer.from(a.toLowerCase(), "hex");
  const bufB = Buffer.from(b.toLowerCase(), "hex");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies a 15-second rotating HMAC-SHA256 QR token against session.qrSecret
 * with a 3-second grace buffer for the immediately preceding time window.
 */
export function verifyQrToken(
  input: QrVerificationInput,
  qrSecret: string,
  nowMs: number = Date.now(),
): QrVerificationResult {
  if (
    !input.sessionId ||
    !Number.isSafeInteger(input.window) ||
    input.window < 0 ||
    !/^[a-f0-9]{64}$/i.test(input.signature)
  ) {
    return { valid: false, reason: "INVALID_FORMAT" };
  }

  const freshness = isQrWindowFresh(input.window, nowMs);
  if (!freshness.fresh) {
    return { valid: false, reason: freshness.reason ?? "EXPIRED_QR_TOKEN" };
  }

  const expectedSignature = computeQrSignature(
    input.sessionId,
    input.window,
    qrSecret,
  );

  if (!timingSafeHexEqual(input.signature, expectedSignature)) {
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }

  return { valid: true };
}
