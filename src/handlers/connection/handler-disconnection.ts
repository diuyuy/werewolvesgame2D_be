import { roomManager } from "../../application/room-manager-instance.js";
import { sessionService } from "../../application/session-service-instance.js";
import { toRoomState } from "../../application/room-state.js";
import type { TypedServerSocket } from "../../types/socket.js";

export function handleDisconnection(socket: TypedServerSocket): void {
	const { playerId, roomId } = socket.data;

	// 이전 소켓의 disconnect가 재접속한 플레이어의 상태를 변경하지 않도록 한다.
	if (!sessionService.disconnectSession(playerId, socket.id)) return;
	if (roomId === null) return;

	const room = roomManager.get(roomId);
	const player = room?.players[playerId];
	if (!room || !player) return;

	player.connected = false;

	socket.nsp.to(roomId).emit("room:state", toRoomState(room));
}
