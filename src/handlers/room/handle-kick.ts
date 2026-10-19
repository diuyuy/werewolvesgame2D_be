import { z } from "zod";
import { ApplicationError } from "../../application/application-error.js";
import {
  removeRoomPlayer,
  requireHost,
  requireLobby,
  requireRoom,
} from "../../application/room-service.js";
import type {
  AckCallback,
  RoomKickPayload,
  TypedServerSocket,
} from "../../types/socket.js";
import { broadcastRoom, detachPlayer, runRoomHandler } from "./common.js";

const payloadSchema = z.strictObject({ targetId: z.string().min(1) });

export function handleKick(
  socket: TypedServerSocket,
  payload: RoomKickPayload,
  ack: AckCallback,
): void {
  runRoomHandler(socket, "room:kick", ack, () => {
    const room = requireRoom(socket.data, socket.id);

    requireHost(room, socket.data.playerId);
    requireLobby(room);

    const parsed = payloadSchema.safeParse(payload);

    if (!parsed.success)
      throw new ApplicationError("BAD_REQUEST", "Invalid kick payload");

    const { targetId } = parsed.data;

    if (
      targetId === socket.data.playerId ||
      !Object.hasOwn(room.players, targetId)
    ) {
      throw new ApplicationError(
        "INVALID_TARGET",
        "Target must be another room member",
      );
    }

    socket.nsp
      .to(room.state.roomId)
      .emit("room:kicked", { playerId: targetId });

    removeRoomPlayer(room, targetId);
    detachPlayer(socket, room.state.roomId, targetId);

    broadcastRoom(socket, room);
    ack({ ok: true });
  });
}
