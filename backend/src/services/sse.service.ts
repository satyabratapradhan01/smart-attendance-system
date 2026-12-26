import type { Response } from "express";
import { getTimeWindow } from "./qr.service.js";

export const sessionClients = new Map<string, Set<Response>>();
const sessionIntervals = new Map<string, ReturnType<typeof setInterval>>();
const heartbeatIntervals = new Map<string, ReturnType<typeof setInterval>>();

function writeSseEvent(res: Response, event: string, data: unknown): void {
  if (res.writableEnded) {
    return;
  }
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/**
 * Registers an SSE client Response for a given sessionId and cleans up on close.
 */
export function addClient(sessionId: string, res: Response): () => void {
  let clients = sessionClients.get(sessionId);
  if (!clients) {
    clients = new Set<Response>();
    sessionClients.set(sessionId, clients);
  }
  clients.add(res);

  if (!heartbeatIntervals.has(sessionId)) {
    const hb = setInterval(() => {
      const current = sessionClients.get(sessionId);
      if (!current || current.size === 0) {
        return;
      }
      for (const client of current) {
        if (!client.writableEnded) {
          client.write(": keepalive\n\n");
        }
      }
    }, 25_000);
    hb.unref?.();
    heartbeatIntervals.set(sessionId, hb);
  }

  const cleanup = () => {
    const current = sessionClients.get(sessionId);
    if (!current) {
      return;
    }
    current.delete(res);
    if (current.size === 0) {
      sessionClients.delete(sessionId);
      const hb = heartbeatIntervals.get(sessionId);
      if (hb) {
        clearInterval(hb);
        heartbeatIntervals.delete(sessionId);
      }
    }
  };

  res.on("close", cleanup);
  return cleanup;
}

/**
 * Broadcasts an SSE event and JSON payload to all connected clients for sessionId.
 */
export function broadcastToSession(
  sessionId: string,
  event: string,
  data: unknown,
): void {
  const clients = sessionClients.get(sessionId);
  if (!clients || clients.size === 0) {
    return;
  }

  for (const res of clients) {
    writeSseEvent(res, event, data);
  }
}

/**
 * Starts (or replaces) a 15-second QR rotation interval for a live session.
 */
export function startSessionInterval(
  sessionId: string,
  onTick: () => void,
  intervalMs: number = 15_000,
): void {
  stopSessionInterval(sessionId);
  const timer = setInterval(onTick, intervalMs);
  timer.unref?.();
  sessionIntervals.set(sessionId, timer);
}

/**
 * Starts a wall-clock-aligned 15-second QR window ticker for a live session.
 * Fires `onWindowRollover` immediately whenever Math.floor(nowMs / 15000) advances,
 * eliminating drift between session start time and HMAC window boundaries.
 */
export function startQrWindowTicker(
  sessionId: string,
  onWindowRollover: (newWindow: number) => void,
  nowFn: () => number = Date.now,
  pollMs: number = 250,
): void {
  stopSessionInterval(sessionId);
  let lastWindow = getTimeWindow(nowFn());

  const timer = setInterval(() => {
    const currentWindow = getTimeWindow(nowFn());
    if (currentWindow !== lastWindow) {
      lastWindow = currentWindow;
      onWindowRollover(currentWindow);
    }
  }, pollMs);

  timer.unref?.();
  sessionIntervals.set(sessionId, timer);
}

/**
 * Clears any active QR rotation interval for sessionId.
 */
export function stopSessionInterval(sessionId: string): void {
  const timer = sessionIntervals.get(sessionId);
  if (timer) {
    clearInterval(timer);
    sessionIntervals.delete(sessionId);
  }
}

/**
 * Clears timers, ends all SSE responses for sessionId, and removes the session entry.
 */
export function removeSession(sessionId: string): void {
  stopSessionInterval(sessionId);

  const hb = heartbeatIntervals.get(sessionId);
  if (hb) {
    clearInterval(hb);
    heartbeatIntervals.delete(sessionId);
  }

  const clients = sessionClients.get(sessionId);
  if (clients) {
    for (const res of clients) {
      if (!res.writableEnded) {
        res.end();
      }
    }
    sessionClients.delete(sessionId);
  }
}

export function getSessionClientCount(sessionId: string): number {
  return sessionClients.get(sessionId)?.size ?? 0;
}

export function hasActiveSessionInterval(sessionId: string): boolean {
  return sessionIntervals.has(sessionId);
}

/**
 * Shuts down all SSE streams and intervals during graceful server termination.
 */
export function shutdownAllSse(): void {
  for (const sessionId of Array.from(sessionIntervals.keys())) {
    stopSessionInterval(sessionId);
  }
  for (const sessionId of Array.from(sessionClients.keys())) {
    removeSession(sessionId);
  }
  for (const hb of heartbeatIntervals.values()) {
    clearInterval(hb);
  }
  heartbeatIntervals.clear();
}
