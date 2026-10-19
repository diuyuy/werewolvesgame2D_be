import { roomManager } from "../../application/room-manager-instance.js";
import { sessionService } from "../../application/session-service-instance.js";
import { toRoomState } from "../../application/room-state.js";
import type { TypedServerSocket } from "../../types/socket.js";

export async function handleConnection(
	socket: TypedServerSocket,
): Promise<void> {
	const { playerId, roomId } = socket.data;
	if (roomId === null) return;

	const room = roomManager.get(roomId);
	if (!room) {
		socket.emit("server:error", {
			code: "ROOM_NOT_FOUND",
			message: "Room not found",
		});
		return;
	}

	const player = room.players[playerId];
	if (!player) {
		socket.emit("server:error", {
			code: "NOT_IN_ROOM",
			message: "Player is not in room",
		});
		return;
	}

	await socket.join(roomId);
	if (!socket.connected) return;

	sessionService.connectSession(playerId, socket.id);
	player.connected = true;

	socket.nsp.to(roomId).emit("room:state", toRoomState(room));
}
