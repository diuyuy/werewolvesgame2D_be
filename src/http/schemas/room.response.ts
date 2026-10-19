import type { PlayerId } from "../../types/game.js";

export interface RoomSessionResponse {
  roomCode: string;
  playerId: PlayerId;
  sessionToken: string;
}

export type CreateRoomResponse = RoomSessionResponse;
export type JoinRoomResponse = RoomSessionResponse;
