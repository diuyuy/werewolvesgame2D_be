import { roomManager } from "../../application/room-manager-instance.js";
import {
  requireHost,
  requireLobby,
  requireRoom,
} from "../../application/room-service.js";
import type { AckCallback, TypedServerSocket } from "../../types/socket.js";
import { detachPlayer, runRoomHandler } from "./common.js";

export function handleClose(socket: TypedServerSocket, ack: AckCallback): void {
  runRoomHandler(socket, "room:close", ack, () => {
    const room = requireRoom(socket.data, socket.id);

    requireHost(room, socket.data.playerId);
    requireLobby(room);

    const roomId = room.state.roomId;

    socket.nsp.to(roomId).emit("room:closed", { reason: "HOST_CLOSED" });

    for (const playerId of Object.keys(room.players))
      detachPlayer(socket, roomId, playerId);

    roomManager.remove(roomId);

    ack({ ok: true });
  });
}
