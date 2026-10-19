import type { GameEngine } from "../games/engine/game-engine.js";
import type { RoomId } from "../types/game.js";
import type { PhaseMachineEvents } from "../types/game-engine.js";
import type { TypedServer } from "../types/socket.js";
import {
  toPrivatePlayerState,
  toPublicGameState,
} from "./game-state.js";
import type { RoomManager, RoomRemovalReason } from "./room-manager.js";
import { sessionService } from "./session-service-instance.js";

type PhaseChangedEvent = PhaseMachineEvents["phase:changed"][0];
type DeadlineChangedEvent = PhaseMachineEvents["phase:deadlineChanged"][0];
interface AttachedRoom {
  gameEngine: GameEngine;
  phaseChangedListener: (event: PhaseChangedEvent) => void;
  deadlineChangedListener: (event: DeadlineChangedEvent) => void;
}

/** 타이머에 의한 전환도 공개/개인 상태와 함께 중계한다. */
export class SocketGateway {
  private readonly attachedRooms = new Map<RoomId, AttachedRoom>();
  private readonly handleRoomCreated = (
    roomId: RoomId,
    engine: GameEngine,
  ): void => {
    this.attachRoom(roomId, engine);
  };
  private readonly handleRoomRemoved = (
    roomId: RoomId,
    engine: GameEngine,
    reason: RoomRemovalReason,
  ): void => {
    this.io.to(roomId).emit("room:closed", { reason });

    for (const playerId of Object.keys(engine.state.players)) {
      sessionService.setRoom(playerId, null);
    }
    for (const socket of this.io.sockets.sockets.values()) {
      if (socket.data.roomId !== roomId) continue;
      sessionService.setRoom(socket.data.playerId, null);
      socket.data.roomId = null;
      void socket.leave(roomId);
    }

    this.detachRoom(roomId);
  };

  constructor(
    private readonly io: TypedServer,
    private readonly roomManager: RoomManager,
  ) {
    for (const room of roomManager.getAll())
      this.attachRoom(room.state.roomId, room.gameEngine);
    roomManager.on("room:created", this.handleRoomCreated);
    roomManager.on("room:removed", this.handleRoomRemoved);
  }

  attachRoom(roomId: RoomId, gameEngine: GameEngine): void {
    if (this.attachedRooms.has(roomId))
      throw new Error(`Socket gateway already attached to room: ${roomId}`);

    const phaseChangedListener = (): void => {
      const state = gameEngine.state;

      for (const id of state.seatOrder) {
        const session = sessionService.getSessionByPlayerId(id);
        const socket = session?.socketId
          ? this.io.sockets.sockets.get(session.socketId)
          : undefined;
        if (socket?.data.roomId === roomId && socket.data.playerId === id)
          socket.emit("game:private", toPrivatePlayerState(state, id));
      }

      this.io.to(roomId).emit("game:state", toPublicGameState(state));
    };

    const deadlineChangedListener = (event: DeadlineChangedEvent): void => {
      // 사격 제출은 ack만 반환하며, 직후 페이즈 전환으로 상태를 전달한다.
      if (event.phase === "HUNTER" || event.phase === "DICTATOR") return;
      this.io.to(roomId).emit("game:timerShortened", {
        phase: event.phase,
        phaseEndsAt: event.phaseEndsAt,
        serverNow: event.changedAt,
      });
    };
    gameEngine.on("phase:changed", phaseChangedListener);
    gameEngine.on("phase:deadlineChanged", deadlineChangedListener);
    this.attachedRooms.set(roomId, {
      gameEngine,
      phaseChangedListener,
      deadlineChangedListener,
    });
  }

  detachRoom(roomId: RoomId): boolean {
    const attached = this.attachedRooms.get(roomId);
    if (!attached) return false;
    attached.gameEngine.off("phase:changed", attached.phaseChangedListener);
    attached.gameEngine.off(
      "phase:deadlineChanged",
      attached.deadlineChangedListener,
    );
    return this.attachedRooms.delete(roomId);
  }

  dispose(): void {
    this.roomManager.off("room:created", this.handleRoomCreated);
    this.roomManager.off("room:removed", this.handleRoomRemoved);
    for (const id of this.attachedRooms.keys()) this.detachRoom(id);
  }
}
