import { randomInt, randomUUID } from "node:crypto";
import { ApplicationError } from "../../application/application-error.js";
import type { Room } from "../../application/room-manager.js";
import { roomManager } from "../../application/room-manager-instance.js";
import { sessionService } from "../../application/session-service-instance.js";
import type {
  CreateRoomResponse,
  JoinRoomResponse,
} from "../schemas/room.response.js";
import type { CreateRoomInput, JoinRoomInput } from "../schemas/room.schema.js";
import { createLobbyPlayer, createLobbyState } from "./room-defaults.js";

const CODE_CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function createRoomCode(): string {
  // 재시도 상한을 두어 코드 공간이 고갈되어도 요청이 무한 반복되지 않는다.
  for (let attempt = 0; attempt < 100; attempt++) {
    const code = Array.from(
      { length: 6 },
      () => CODE_CHARACTERS[randomInt(CODE_CHARACTERS.length)],
    ).join("");
    if (!roomManager.getByCode(code)) return code;
  }

  throw new Error("Failed to allocate a unique room code");
}

function toSummary(room: Room) {
  return {
    roomId: room.state.roomId,
    roomCode: room.state.roomCode,
    title: room.title,
    maxPlayers: room.maxPlayers,
    playerCount: Object.keys(room.players).length,
    isPrivate: room.isPrivate,
    status: room.state.phase === "LOBBY" ? "LOBBY" : "IN_GAME",
  };
}

export function listRooms() {
  return roomManager
    .getAll()
    .filter((room) => !room.isPrivate)
    .map(toSummary);
}

export function createRoom(input: CreateRoomInput): CreateRoomResponse {
  const roomId = randomUUID();
  const roomCode = createRoomCode();
  const session = sessionService.createSession(input.nickname);

  try {
    const host = createLobbyPlayer(session.playerId, session.nickname);
    roomManager.create(createLobbyState(roomId, roomCode, host), {
      title: input.title,
      maxPlayers: input.maxPlayers,
      isPrivate: input.isPrivate,
    });
    sessionService.setRoom(session.playerId, roomId);

    return {
      roomCode,
      playerId: session.playerId,
      sessionToken: session.sessionToken,
    };
  } catch (error) {
    sessionService.deleteSession(session.playerId);
    throw error;
  }
}

export function joinRoom(input: JoinRoomInput): JoinRoomResponse {
  const room = roomManager.getByCode(input.roomCode);
  if (!room) throw new ApplicationError("ROOM_NOT_FOUND", "Room not found");

  const session = sessionService.createSession(input.nickname);

  try {
    roomManager.join(
      room.state.roomId,
      createLobbyPlayer(session.playerId, session.nickname),
    );
    sessionService.setRoom(session.playerId, room.state.roomId);

    return {
      roomCode: room.state.roomCode,
      playerId: session.playerId,
      sessionToken: session.sessionToken,
    };
  } catch (error) {
    sessionService.deleteSession(session.playerId);
    throw error;
  }
}
