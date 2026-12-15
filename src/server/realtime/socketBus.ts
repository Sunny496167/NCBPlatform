import type { Server as SocketIOServer } from "socket.io";

declare global {
  var __ncbSocketIO: SocketIOServer | undefined;
}

export function setSocketIO(io: SocketIOServer): void {
  globalThis.__ncbSocketIO = io;
}

export function getSocketIO(): SocketIOServer | null {
  return globalThis.__ncbSocketIO ?? null;
}

export function emitToRoom(room: string, event: string, payload: unknown): boolean {
  const io = getSocketIO();
  if (!io) return false;
  io.to(room).emit(event, payload);
  return true;
}

export function emitPublicEvent(event: string, payload: unknown): boolean {
  const io = getSocketIO();
  if (!io) return false;
  io.emit(event, payload);
  return true;
}
