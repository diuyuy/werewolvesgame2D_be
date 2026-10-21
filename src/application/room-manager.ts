import { EventEmitter } from "node:events";
import { GameEngine } from "../games/engine/game-engine.js";
import { MAX_ROOM_PLAYERS, PLAYER_COLORS, type GameState, type PlayerState, type RoomId } from "../types/game.js";
import { ApplicationError } from "./application-error.js";

export interface RoomMetadata {
  title: string;
  maxPlayers: number;
  isPrivate: boolean;
}

export interface Room extends RoomMetadata {
  gameEngine: GameEngine;
  players: Record<string, PlayerState>;
  state: GameState;
}

export type RoomRemovalReason = "EMPTY" | "HOST_CLOSED" | "SERVER";

interface RoomManagerEvents {
  "room:created": [roomId: RoomId, gameEngine: GameEngine];
  "room:removed": [
    roomId: RoomId,
    gameEngine: GameEngine,
    reason: RoomRemovalReason,
  ];
}

export class RoomManager extends EventEmitter<RoomManagerEvents> {
  private readonly rooms = new Map<RoomId, Room>();

  create(state: GameState, metadata: RoomMetadata): Room {
    const roomId = state.roomId;
    if (this.rooms.has(roomId)) {
      throw new Error(`Room already exists: ${roomId}`);
    }

    if (!Number.isSafeInteger(metadata.maxPlayers) || metadata.maxPlayers < 2 || metadata.maxPlayers > MAX_ROOM_PLAYERS) {
      throw new ApplicationError("SETTINGS_INVALID", "Max players must be between 2 and 14");
    }
    state.settings.maxPlayers = metadata.maxPlayers;

    const room: Room = {
      ...metadata,
      gameEngine: new GameEngine(state),
      players: state.players,
      state,
    };
    this.rooms.set(roomId, room);
    this.emit("room:created", roomId, room.gameEngine);

    return room;
  }

  get(roomId: RoomId): Room | undefined {
    return this.rooms.get(roomId);
  }

  getByCode(roomCode: string): Room | undefined {
    return this.getAll().find((room) => room.state.roomCode === roomCode);
  }

  getAll(): Room[] {
    return [...this.rooms.values()];
  }

  join(roomId: RoomId, player: PlayerState): Room {
    const room = this.get(roomId);
    if (!room) throw new ApplicationError("ROOM_NOT_FOUND", "Room not found");
    if (room.state.phase !== "LOBBY") {
      throw new ApplicationError("ROOM_IN_GAME", "Cannot join a running game");
    }
    if (Object.hasOwn(room.players, player.id)) {
      throw new ApplicationError(
        "ALREADY_IN_ROOM",
        "Player is already in room",
      );
    }
    if (
      Object.values(room.players).some(
        (member) => member.nickname === player.nickname,
      )
    ) {
      throw new ApplicationError(
        "NICKNAME_TAKEN",
        "Nickname is already used in this room",
      );
    }

    if (Object.keys(room.players).length >= room.maxPlayers) {
      throw new ApplicationError("ROOM_FULL", "Room is full");
    }

    const usedColors = new Set(Object.values(room.players).map((member) => member.color));
    const color = PLAYER_COLORS.find((candidate) => !usedColors.has(candidate));
    if (!color) throw new ApplicationError("ROOM_FULL", "No player colors available");
    player.color = color;
    player.seatIndex = room.state.seatOrder.length;
    room.players[player.id] = player;
    room.state.seatOrder.push(player.id);

    return room;
  }

  removeAll(): number {
    let deletedCount = 0;
    for (const roomId of [...this.rooms.keys()]) {
      if (this.remove(roomId)) deletedCount += 1;
    }
    return deletedCount;
  }

  remove(roomId: RoomId, reason: RoomRemovalReason = "SERVER"): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;

    this.emit("room:removed", roomId, room.gameEngine, reason);
    room.gameEngine.dispose();

    return this.rooms.delete(roomId);
  }
}
