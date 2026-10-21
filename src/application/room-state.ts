import type { RoomState } from "../types/socket.js";
import type { Room } from "./room-manager.js";

export function toRoomState(room: Room): RoomState {
  return {
    roomId: room.state.roomId,
    title: room.title,
    maxPlayers: room.maxPlayers,
    isPrivate: room.isPrivate,
    status: room.state.phase === "LOBBY" ? "LOBBY" : "IN_GAME",
    hostId: room.state.hostId,
    players: room.state.seatOrder.map((id) => {
      const member = room.players[id];
      return {
        id: member.id,
        nickname: member.nickname,
        color: member.color,
        isHost: id === room.state.hostId,
        ready: member.ready,
        connected: member.connected,
      };
    }),
    settings: room.state.settings,
  };
}
