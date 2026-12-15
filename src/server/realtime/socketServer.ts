import type { Server as HttpServer } from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import Redis from "ioredis";
import { getEnv } from "../config/env";
import { logger } from "../config/logger";
import { setSocketIO } from "./socketBus";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export async function attachSocketServer(httpServer: HttpServer): Promise<SocketIOServer> {
  const env = getEnv();

  const io = new SocketIOServer(httpServer, {
    path: "/api/socket",
    addTrailingSlash: false,
    cors: {
      origin: env.NEXT_PUBLIC_APP_URL,
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  if (env.REDIS_URL) {
    try {
      const pubClient = new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 2 });
      const subClient = pubClient.duplicate();
      pubClient.on("error", () => {});
      subClient.on("error", () => {});
      await Promise.all([pubClient.connect(), subClient.connect()]);
      io.adapter(createAdapter(pubClient, subClient));
      logger.info("Socket.IO Redis adapter attached");
    } catch {
      logger.warn("Redis unavailable for Socket.IO adapter; using in-memory adapter");
    }
  }

  io.on("connection", (socket) => {
    socket.on("auction:join", (payload: { auctionId?: string }) => {
      const auctionId = payload?.auctionId;
      if (typeof auctionId === "string" && OBJECT_ID_REGEX.test(auctionId)) {
        void socket.join(`auction:${auctionId}`);
      }
    });

    socket.on("auction:leave", (payload: { auctionId?: string }) => {
      const auctionId = payload?.auctionId;
      if (typeof auctionId === "string" && OBJECT_ID_REGEX.test(auctionId)) {
        void socket.leave(`auction:${auctionId}`);
      }
    });

    socket.on("match:join", (payload: { matchId?: string }) => {
      const matchId = payload?.matchId;
      if (typeof matchId === "string" && OBJECT_ID_REGEX.test(matchId)) {
        void socket.join(`match:${matchId}`);
      }
    });

    socket.on("match:leave", (payload: { matchId?: string }) => {
      const matchId = payload?.matchId;
      if (typeof matchId === "string" && OBJECT_ID_REGEX.test(matchId)) {
        void socket.leave(`match:${matchId}`);
      }
    });
  });

  setSocketIO(io);
  return io;
}
