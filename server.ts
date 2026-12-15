import { createServer } from "node:http";
import { parse } from "node:url";
import next from "next";
import { getEnv } from "./src/server/config/env";
import { logger } from "./src/server/config/logger";
import { attachSocketServer } from "./src/server/realtime/socketServer";

async function bootstrap() {
  const env = getEnv();
  const dev = env.NODE_ENV !== "production";
  const app = next({ dev, hostname: "0.0.0.0", port: env.PORT });
  const handle = app.getRequestHandler();

  await app.prepare();

  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url ?? "/", true);
    void handle(req, res, parsedUrl);
  });

  await attachSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "NCBPlatform server listening");
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "Shutting down NCBPlatform server");
    httpServer.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, "Failed to start NCBPlatform server");
  process.exit(1);
});
