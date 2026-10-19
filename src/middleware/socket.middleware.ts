import type { ExtendedError } from "socket.io";
import { sessionService } from "../application/session-service-instance.js";
import type { SocketError, TypedServerSocket } from "../types/socket.js";

export function socketAuthMiddleware(
  socket: TypedServerSocket,
  next: (error?: ExtendedError) => void,
): void {
  const sessionToken: unknown = socket.handshake.auth?.sessionToken;
  const session =
    typeof sessionToken === "string"
      ? sessionService.getSessionByToken(sessionToken)
      : undefined;

  if (!session) {
    const data: SocketError = {
      code: "INVALID_SESSION",
      message: "Invalid session",
    };
    const error: ExtendedError = new Error(data.message);
    error.data = data;
    next(error);
    return;
  }

  socket.data = {
    playerId: session.playerId,
    nickname: session.nickname,
    roomId: session.roomId,
  };

  next();
}
