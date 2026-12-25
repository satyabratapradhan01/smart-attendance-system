import "dotenv/config";
import app from "./app.js";
import { env } from "./config/env.js";
import { disconnectPrisma } from "./lib/prisma.js";
import { shutdownAllSse } from "./services/sse.service.js";

const server = app.listen(env.PORT, () => {
  console.log(`Server running on port ${env.PORT}`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}, shutting down server...`);
  shutdownAllSse();
  server.close(async (err) => {
    try {
      await disconnectPrisma();
    } catch {
      // Ignore disconnect errors during shutdown
    }
    if (err) {
      console.error("Error while closing server:", err.message);
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
