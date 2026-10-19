import { roomManager } from "../../application/room-manager-instance.js";
import {
  requireHost,
  requireLobby,
  requireRoom,
} from "../../application/room-service.js";
import type { AckCallback, TypedServerSocket } from "../../types/socket.js";
import { runRoomHandler } from "./common.js";

export function handleClose(socket: TypedServerSocket, ack: AckCallback): void {
  runRoomHandler(socket, "room:close", ack, () => {
    const room = requireRoom(socket.data, socket.id);

    requireHost(room, socket.data.playerId);
    requireLobby(room);

    const roomId = room.state.roomId;

    roomManager.remove(roomId, "HOST_CLOSED");

    ack({ ok: true });
  });
}
