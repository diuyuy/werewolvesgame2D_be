import { ApplicationError } from "../../application/application-error.js";
import {
  toPrivatePlayerState,
  toPublicGameState,
} from "../../application/game-state.js";
import type { Room } from "../../application/room-manager.js";
import { requireRoom } from "../../application/room-service.js";
import { sessionService } from "../../application/session-service-instance.js";
import type { Phase } from "../../types/game.js";
import type { GameCmd } from "../../types/game-engine.js";
import type {
  Ack,
  AckCallback,
  ClientToServerEvents,
  TypedServerSocket,
} from "../../types/socket.js";

export function runGameHandler<T>(
  socket: TypedServerSocket,
  event: keyof ClientToServerEvents,
  ack: AckCallback<T>,
  action: (room: Room) => void,
): void {
  if (typeof ack !== "function") {
    socket.emit("server:error", {
      event,
      code: "BAD_REQUEST",
      message: "Acknowledgement callback is required",
    });
    return;
  }
  try {
    action(requireRoom(socket.data, socket.id));
  } catch (error) {
    if (!(error instanceof ApplicationError))
      console.error(`Failed to handle ${event}`, error);
    ack({
      ok: false,
      error:
        error instanceof ApplicationError
          ? error.toSocketError()
          : { code: "INTERNAL", message: "Internal server error" },
    });
  }
}

export function emitPrivate(
  socket: TypedServerSocket,
  room: Room,
  id: string,
): void {
  const session = sessionService.getSessionByPlayerId(id);
  const target = session?.socketId
    ? socket.nsp.sockets.get(session.socketId)
    : undefined;
  if (target?.data.roomId === room.state.roomId && target.data.playerId === id)
    target.emit("game:private", toPrivatePlayerState(room.state, id));
}

export function broadcastGame(socket: TypedServerSocket, room: Room): void {
  socket.nsp
    .to(room.state.roomId)
    .emit("game:state", toPublicGameState(room.state));
  for (const id of room.state.seatOrder) emitPrivate(socket, room, id);
}

export function submitCommand<T>(
  room: Room,
  phase: Phase,
  cmd: GameCmd,
): Ack<T> {
  if (room.state.phase === "LOBBY")
    throw new ApplicationError("NOT_IN_GAME", "Game has not started");
  if (room.state.phase !== phase)
    throw new ApplicationError(
      "WRONG_PHASE",
      "Action is not allowed in this phase",
    );
  if (room.state.phaseEndsAt !== null && Date.now() >= room.state.phaseEndsAt)
    throw new ApplicationError("PHASE_ENDED", "Phase has ended");

  return room.gameEngine.handleCommand(cmd) as Ack<T>;
}

export function requirePayload(
  value: unknown,
): asserts value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ApplicationError("BAD_REQUEST", "Invalid payload");
}
