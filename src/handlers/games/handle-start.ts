import { requireHost, requireLobby } from "../../application/room-service.js";
import { validateRoomSettings } from "../../application/room-settings.js";
import type { AckCallback, TypedServerSocket } from "../../types/socket.js";
import { broadcastRoom } from "../room/common.js";
import { broadcastGame, runGameHandler } from "./common.js";

export function handleStart(socket: TypedServerSocket, ack: AckCallback): void {
  runGameHandler(socket, "game:start", ack, (room) => {
    requireHost(room, socket.data.playerId);
    requireLobby(room);

    const issues = validateRoomSettings(
      room.state.settings,
      room.state.seatOrder.length,
    );

    if (issues.length) {
      ack({
        ok: false,
        error: { code: "SETTINGS_INVALID", message: "Invalid game settings" },
        issues,
      });
      return;
    }

    if (Object.values(room.players).some((p) => !p.connected || (p.id !== room.state.hostId && !p.ready))) {
      ack({
        ok: false,
        error: {
          code: "NOT_ALL_READY",
          message: "All players must be ready and connected",
        },
      });
      return;
    }
    room.gameEngine.phaseMachine.enterPhase("ROLE_REVEAL");

    // 방 상태(status: IN_GAME)를 먼저 알려 클라이언트가 게임 화면으로 넘어가게 한다.
    broadcastRoom(socket, room);
    broadcastGame(socket, room);

    ack({ ok: true });
  });
}
