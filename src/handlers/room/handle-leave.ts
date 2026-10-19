import { roomManager } from "../../application/room-manager-instance.js";
import {
  removeRoomPlayer,
  requireLobby,
  requireRoom,
} from "../../application/room-service.js";
import type { AckCallback, TypedServerSocket } from "../../types/socket.js";
import { broadcastRoom, detachPlayer, runRoomHandler } from "./common.js";

export function handleLeave(socket: TypedServerSocket, ack: AckCallback): void {
  runRoomHandler(socket, "room:leave", ack, () => {
    const room = requireRoom(socket.data, socket.id);

    requireLobby(room);

    const roomId = room.state.roomId;
    const empty = removeRoomPlayer(room, socket.data.playerId);

    if (empty) socket.nsp.to(roomId).emit("room:closed", { reason: "EMPTY" });

    detachPlayer(socket, roomId, socket.data.playerId);

    if (empty) roomManager.remove(roomId);
    else broadcastRoom(socket, room);

    ack({ ok: true });
  });
}
