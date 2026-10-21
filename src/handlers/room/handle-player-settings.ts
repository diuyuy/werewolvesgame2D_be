import { ApplicationError } from "../../application/application-error.js";
import {
  setColorSchema,
  setNicknameSchema,
  setReadySchema,
} from "../../application/player-profile.js";
import { requireLobby, requireRoom } from "../../application/room-service.js";
import { sessionService } from "../../application/session-service-instance.js";
import type {
  AckCallback,
  RoomSetColorPayload,
  RoomSetNicknamePayload,
  RoomSetReadyPayload,
  TypedServerSocket,
} from "../../types/socket.js";
import { broadcastRoom, runRoomHandler } from "./common.js";

export function handleSetReady(
  socket: TypedServerSocket,
  payload: RoomSetReadyPayload,
  ack: AckCallback,
): void {
  runRoomHandler(socket, "room:setReady", ack, () => {
    const room = requireRoom(socket.data, socket.id);
    requireLobby(room);
    if (room.state.hostId === socket.data.playerId)
      throw new ApplicationError("BAD_REQUEST", "The host cannot set ready status");
    const parsed = setReadySchema.safeParse(payload);
    if (!parsed.success)
      throw new ApplicationError("BAD_REQUEST", "Invalid ready payload");
    room.players[socket.data.playerId].ready = parsed.data.ready;
    broadcastRoom(socket, room);
    ack({ ok: true });
  });
}

export function handleSetNickname(
  socket: TypedServerSocket,
  payload: RoomSetNicknamePayload,
  ack: AckCallback,
): void {
  runRoomHandler(socket, "room:setNickname", ack, () => {
    const room = requireRoom(socket.data, socket.id);
    requireLobby(room);
    if (!payload || typeof payload !== "object" || !("nickname" in payload))
      throw new ApplicationError("BAD_REQUEST", "Invalid nickname payload");
    const parsed = setNicknameSchema.safeParse(payload);
    if (!parsed.success)
      throw new ApplicationError("NICKNAME_INVALID", "Nickname must be 1–20 letters, numbers or underscores");
    const playerId = socket.data.playerId;
    const { nickname } = parsed.data;
    if (Object.values(room.players).some((p) => p.id !== playerId && p.nickname === nickname))
      throw new ApplicationError("NICKNAME_TAKEN", "Nickname is already used in this room");
    room.players[playerId].nickname = nickname;
    sessionService.setNickname(playerId, nickname);
    for (const memberSocket of socket.nsp.sockets.values()) {
      if (memberSocket.data.playerId === playerId)
        memberSocket.data.nickname = nickname;
    }
    broadcastRoom(socket, room);
    ack({ ok: true });
  });
}

export function handleSetColor(
  socket: TypedServerSocket,
  payload: RoomSetColorPayload,
  ack: AckCallback,
): void {
  runRoomHandler(socket, "room:setColor", ack, () => {
    const room = requireRoom(socket.data, socket.id);
    requireLobby(room);
    const parsed = setColorSchema.safeParse(payload);
    if (!parsed.success)
      throw new ApplicationError("BAD_REQUEST", "Invalid color payload");
    const playerId = socket.data.playerId;
    const { color } = parsed.data;
    if (Object.values(room.players).some((p) => p.id !== playerId && p.color === color))
      throw new ApplicationError("COLOR_TAKEN", "Color is already used in this room");
    room.players[playerId].color = color;
    broadcastRoom(socket, room);
    ack({ ok: true });
  });
}
