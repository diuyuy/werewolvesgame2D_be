import { roomManager } from "../../application/room-manager-instance.js";
import { sessionService } from "../../application/session-service-instance.js";
import type { LobbyPlayer, TypedServerSocket } from "../../types/socket.js";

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

  const players: LobbyPlayer[] = Object.values(room.players).map((member) => ({
    id: member.id,
    nickname: member.nickname,
    isHost: member.id === room.state.hostId,
    ready: member.ready,
    connected: member.connected,
  }));

  socket.nsp.to(roomId).emit("room:state", {
    roomId,
    title: room.title,
    maxPlayers: room.maxPlayers,
    isPrivate: room.isPrivate,
    status: room.state.phase === "LOBBY" ? "LOBBY" : "IN_GAME",
    hostId: room.state.hostId,
    players,
    settings: room.state.settings,
  });
}
