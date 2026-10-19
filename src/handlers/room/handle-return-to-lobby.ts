import {
  requireHost,
  requireRoom,
  returnRoomToLobby,
} from "../../application/room-service.js";
import type { AckCallback, TypedServerSocket } from "../../types/socket.js";
import { broadcastRoom, runRoomHandler } from "./common.js";

export function handleReturnToLobby(
  socket: TypedServerSocket,
  ack: AckCallback,
): void {
  runRoomHandler(socket, "room:returnToLobby", ack, () => {
    const room = requireRoom(socket.data, socket.id);

    requireHost(room, socket.data.playerId);

    const previousPhase = room.state.phase;

    returnRoomToLobby(room);

    if (previousPhase !== "LOBBY")
      socket.nsp.to(room.state.roomId).emit("game:phase-changed", "LOBBY");

    broadcastRoom(socket, room);

    ack({ ok: true });
  });
}
