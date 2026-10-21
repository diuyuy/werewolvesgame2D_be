import { ApplicationError } from "../../application/application-error.js";
import type { Room } from "../../application/room-manager.js";
import { toRoomState } from "../../application/room-state.js";
import { sessionService } from "../../application/session-service-instance.js";
import type { AckCallback, TypedServerSocket } from "../../types/socket.js";

export function runRoomHandler<T>(
  socket: TypedServerSocket,
  event:
    | "room:setReady"
    | "room:setNickname"
    | "room:setColor"
    | "room:leave"
    | "room:close"
    | "room:kick"
    | "room:updateSettings"
    | "room:returnToLobby",
  ack: AckCallback<T>,
  action: () => void,
): void {
  // Untrusted clients may omit ack. Do not allow a malformed event to mutate state.
  if (typeof ack !== "function") {
    socket.emit("server:error", {
      event,
      code: "BAD_REQUEST",
      message: "Acknowledgement callback is required",
    });
    return;
  }
  try {
    action();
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

export function broadcastRoom(socket: TypedServerSocket, room: Room): void {
  socket.nsp.to(room.state.roomId).emit("room:state", toRoomState(room));
}

/** Clear even superseded sockets so they cannot keep receiving room broadcasts. */
export function detachPlayer(
  socket: TypedServerSocket,
  roomId: string,
  playerId: string,
): void {
  sessionService.setRoom(playerId, null);

  for (const memberSocket of socket.nsp.sockets.values()) {
    if (
      memberSocket.data.playerId !== playerId ||
      memberSocket.data.roomId !== roomId
    )
      continue;
    memberSocket.data.roomId = null;
    void memberSocket.leave(roomId);
  }
}
