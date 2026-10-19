import {
  toPrivatePlayerState,
  toPublicGameState,
} from "../../application/game-state.js";
import { toRoomState } from "../../application/room-state.js";
import type {
  AckCallback,
  GameSyncPayload,
  TypedServerSocket,
} from "../../types/socket.js";
import { runGameHandler } from "./common.js";

export function handleSync(
  socket: TypedServerSocket,
  ack: AckCallback<GameSyncPayload>,
): void {
  runGameHandler(socket, "game:sync", ack, (room) => {
    const game =
      room.state.phase === "LOBBY" ? null : toPublicGameState(room.state);
    const me = game
      ? toPrivatePlayerState(room.state, socket.data.playerId)
      : null;
    if (game) socket.emit("game:state", game);
    if (me) socket.emit("game:private", me);
    // Day chat storage is not implemented yet; chat handlers are outside this change.
    ack({ ok: true, data: { room: toRoomState(room), game, me, dayChat: [] } });
  });
}
