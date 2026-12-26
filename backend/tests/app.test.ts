import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { spawn } from "node:child_process";
import type { AddressInfo } from "node:net";
import app from "../src/app.js";
import { env, parseEnv } from "../src/config/env.js";

async function withServer(
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  try {
    const address = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

async function getFreePort(): Promise<number> {
  const srv = net.createServer();
  await new Promise<void>((resolve) => {
    srv.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (srv.address() as AddressInfo).port;
  await new Promise<void>((resolve, reject) => {
    srv.close((err) => (err ? reject(err) : resolve()));
  });
  return port;
}

test("GET /api/health returns 200 with status, uptime, and ISO timestamp", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-powered-by"), null);

    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.success, true);
    assert.equal(body.status, "ok");
    assert.equal(body.message, "Backend is running!");
    assert.equal(typeof body.uptime, "number");
    assert.ok((body.uptime as number) >= 0);
    assert.equal(typeof body.timestamp, "string");
    assert.ok(!Number.isNaN(Date.parse(body.timestamp as string)));
  });
});

test("GET /api/health generates fresh timestamp and uptime per request", async () => {
  await withServer(async (baseUrl) => {
    const first = (await (await fetch(`${baseUrl}/api/health`)).json()) as {
      uptime: number;
      timestamp: string;
    };
    await new Promise((resolve) => setTimeout(resolve, 20));
    const second = (await (await fetch(`${baseUrl}/api/health`)).json()) as {
      uptime: number;
      timestamp: string;
    };

    assert.ok(Date.parse(second.timestamp) >= Date.parse(first.timestamp));
    assert.ok(second.uptime >= first.uptime);
  });
});

test("POST /api/health returns 404 JSON instead of 500", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`, { method: "POST" });
    assert.equal(res.status, 404);
    const body = (await res.json()) as Record<string, unknown>;
    assert.deepEqual(body, { success: false, error: "Route not found" });
  });
});

test("malformed JSON body returns sanitized 400 without stack trace", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/unknown`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad-json",
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as Record<string, unknown>;
    assert.deepEqual(body, { success: false, error: "Invalid JSON payload" });
  });
});

test("oversized JSON payload (>16kb) returns 413", async () => {
  await withServer(async (baseUrl) => {
    const oversized = JSON.stringify({ data: "a".repeat(20_000) });
    const res = await fetch(`${baseUrl}/api/unknown`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: oversized,
    });
    assert.equal(res.status, 413);
    const body = (await res.json()) as Record<string, unknown>;
    assert.deepEqual(body, {
      success: false,
      error: "Request payload too large",
    });
  });
});

test("CORS allows configured CLIENT_URL and omits header for disallowed origins", async () => {
  await withServer(async (baseUrl) => {
    const allowed = await fetch(`${baseUrl}/api/health`, {
      headers: { origin: env.CLIENT_URL },
    });
    assert.equal(
      allowed.headers.get("access-control-allow-origin"),
      env.CLIENT_URL,
    );
    assert.equal(
      allowed.headers.get("access-control-allow-credentials"),
      "true",
    );

    const blocked = await fetch(`${baseUrl}/api/health`, {
      headers: { origin: "https://evil.example.com" },
    });
    assert.equal(blocked.headers.get("access-control-allow-origin"), null);
  });
});

test("parseEnv falls back to PORT 5000 when unset or empty and enforces production requirements", () => {
  const unsetPort = parseEnv({ NODE_ENV: "development" });
  assert.equal(unsetPort.PORT, 5000);
  assert.equal(unsetPort.COOKIE_SECURE, false);

  const emptyPort = parseEnv({ NODE_ENV: "test", PORT: "   " });
  assert.equal(emptyPort.PORT, 5000);

  const multiOrigins = parseEnv({
    NODE_ENV: "development",
    CLIENT_URL: "http://localhost:5173, https://192.168.1.50:5173",
    CLIENT_URLS: "https://demo.trycloudflare.com, http://localhost:5173",
  });
  assert.equal(multiOrigins.CLIENT_URL, "http://localhost:5173");
  assert.deepEqual(multiOrigins.ALLOWED_ORIGINS, [
    "http://localhost:5173",
    "https://192.168.1.50:5173",
    "https://demo.trycloudflare.com",
  ]);

  const gmailEnv = parseEnv({
    NODE_ENV: "development",
    EMAIL: "sender@gmail.com",
    EMAIL_PASS: "app-password-here",
  });
  assert.equal(gmailEnv.SMTP_HOST, "smtp.gmail.com");
  assert.equal(gmailEnv.SMTP_USER, "sender@gmail.com");
  assert.equal(gmailEnv.SMTP_PASS, "app-password-here");
  assert.equal(gmailEnv.SMTP_FROM, "sender@gmail.com");

  assert.throws(
    () =>
      parseEnv({
        NODE_ENV: "production",
        JWT_SECRET: "short-secret-value-leak-check",
      }),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.ok(!err.message.includes("short-secret-value-leak-check"));
      return true;
    },
  );
});

test("server entrypoint boots and serves GET /api/health on configured PORT", async () => {
  const port = await getFreePort();
  const child = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await new Promise<void>((resolve, reject) => {
      let stdout = "";
      let stderr = "";
      const timeout = setTimeout(() => {
        reject(new Error(`Server boot timed out. stdout=${stdout} stderr=${stderr}`));
      }, 8000);

      child.stdout.on("data", (chunk: Buffer) => {
        stdout += chunk.toString("utf8");
        if (stdout.includes(`Server running on port ${port}`)) {
          clearTimeout(timeout);
          resolve();
        }
      });

      child.stderr.on("data", (chunk: Buffer) => {
        stderr += chunk.toString("utf8");
      });

      child.on("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`Server exited early with code ${code}: ${stderr}`));
      });
    });

    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.status, "ok");
  } finally {
    child.kill("SIGTERM");
    await new Promise<void>((resolve) => {
      if (child.exitCode !== null || child.signalCode !== null) {
        resolve();
        return;
      }
      child.once("exit", () => resolve());
      setTimeout(() => {
        child.kill("SIGKILL");
        resolve();
      }, 1500);
    });
  }
});

