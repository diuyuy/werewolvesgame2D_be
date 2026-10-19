import type { GameEngine } from "../games/engine/game-engine.js";
import type { RoomId } from "../types/game.js";
import type { PhaseMachineEvents } from "../types/game-engine.js";
import type { TypedServer } from "../types/socket.js";
import type { RoomManager } from "./room-manager.js";

type PhaseChangedEvent = PhaseMachineEvents["phase:changed"][0];

interface AttachedRoom {
  gameEngine: GameEngine;
  phaseChangedListener: (event: PhaseChangedEvent) => void;
}

/** 엔진의 페이즈 전환 이벤트를 해당 소켓 방으로 중계한다. */
export class SocketGateway {
  private readonly attachedRooms = new Map<RoomId, AttachedRoom>();

  private readonly handleRoomCreated = (
    roomId: RoomId,
    gameEngine: GameEngine,
  ): void => {
    this.attachRoom(roomId, gameEngine);
  };

  private readonly handleRoomRemoved = (roomId: RoomId): void => {
    this.detachRoom(roomId);
  };

  constructor(
    private readonly io: TypedServer,
    private readonly roomManager: RoomManager,
  ) {
    for (const room of roomManager.getAll()) {
      this.attachRoom(room.state.roomId, room.gameEngine);
    }

    roomManager.on("room:created", this.handleRoomCreated);
    roomManager.on("room:removed", this.handleRoomRemoved);
  }

  attachRoom(roomId: RoomId, gameEngine: GameEngine): void {
    if (this.attachedRooms.has(roomId)) {
      throw new Error(`Socket gateway already attached to room: ${roomId}`);
    }

    const phaseChangedListener = (event: PhaseChangedEvent): void => {
      this.io.to(roomId).emit("game:phase-changed", event.to);
    };
    gameEngine.on("phase:changed", phaseChangedListener);

    this.attachedRooms.set(roomId, { gameEngine, phaseChangedListener });
  }

  detachRoom(roomId: RoomId): boolean {
    const attachedRoom = this.attachedRooms.get(roomId);
    if (!attachedRoom) return false;

    attachedRoom.gameEngine.off(
      "phase:changed",
      attachedRoom.phaseChangedListener,
    );

    return this.attachedRooms.delete(roomId);
  }

  dispose(): void {
    this.roomManager.off("room:created", this.handleRoomCreated);
    this.roomManager.off("room:removed", this.handleRoomRemoved);

    for (const roomId of this.attachedRooms.keys()) this.detachRoom(roomId);
  }
}
