import {
  createLobbyPlayer,
  createLobbyState,
} from "../http/services/room-defaults.js";
import type { SocketData } from "../types/socket.js";
import { ApplicationError } from "./application-error.js";
import type { Room } from "./room-manager.js";
import { roomManager } from "./room-manager-instance.js";
import { sessionService } from "./session-service-instance.js";

export function requireRoom(data: SocketData, socketId: string): Room {
  const session = sessionService.getSessionByPlayerId(data.playerId);
  if (!session || session.socketId !== socketId) {
    throw new ApplicationError(
      "INVALID_SESSION",
      "Socket is not the current session connection",
    );
  }
  if (data.roomId === null || session.roomId !== data.roomId) {
    throw new ApplicationError("NOT_IN_ROOM", "Player is not in a room");
  }
  const room = roomManager.get(data.roomId);
  if (!room) throw new ApplicationError("ROOM_NOT_FOUND", "Room not found");
  if (!Object.hasOwn(room.players, data.playerId)) {
    throw new ApplicationError("NOT_IN_ROOM", "Player is not in this room");
  }
  return room;
}

export function requireHost(room: Room, playerId: string): void {
  if (room.state.hostId !== playerId)
    throw new ApplicationError(
      "NOT_HOST",
      "Only the host can perform this action",
    );
}

export function requireLobby(room: Room): void {
  if (room.state.phase !== "LOBBY")
    throw new ApplicationError(
      "NOT_LOBBY",
      "Action is only allowed in the lobby",
    );
}

/** Returns whether the room became empty. */
export function removeRoomPlayer(room: Room, playerId: string): boolean {
  delete room.players[playerId];
  room.state.seatOrder = room.state.seatOrder.filter((id) => id !== playerId);
  for (const [index, id] of room.state.seatOrder.entries())
    room.players[id].seatIndex = index;
  sessionService.setRoom(playerId, null);
  if (room.state.seatOrder.length === 0) return true;
  if (room.state.hostId === playerId)
    room.state.hostId = room.state.seatOrder[0];
  return false;
}

export function returnRoomToLobby(room: Room): void {
  room.gameEngine.phaseMachine.stop();
  const players = room.players;

  for (const id of room.state.seatOrder) {
    const previous = players[id];
    const player = createLobbyPlayer(id, previous.nickname);
    player.ready = true;
    player.color = previous.color;
    player.connected = previous.connected;
    player.seatIndex = previous.seatIndex;
    players[id] = player;
  }

  const state = createLobbyState(
    room.state.roomId,
    room.state.roomCode,
    players[room.state.hostId],
  );

  state.settings = room.state.settings;
  state.players = players;
  state.seatOrder = [...room.state.seatOrder];
  // Keep the object identity shared by Room, GameEngine and PhaseMachine.
  Object.assign(room.state, state);
}
