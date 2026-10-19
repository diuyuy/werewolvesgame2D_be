import { ApplicationError } from "../../application/application-error.js";
import { isNightAction } from "../../games/core/night/night-ability/ability-rules.js";
import type {
  AckCallback,
  NightSubmitActionAckData,
  NightSubmitActionPayload,
  TypedServerSocket,
} from "../../types/socket.js";
import {
  emitPrivate,
  requirePayload,
  runGameHandler,
  submitCommand,
} from "./common.js";

export function handleSubmitAction(
  socket: TypedServerSocket,
  payload: NightSubmitActionPayload,
  ack: AckCallback<NightSubmitActionAckData | undefined>,
): void {
  runGameHandler(socket, "night:submitAction", ack, (room) => {
    requirePayload(payload);
    if (!isNightAction(payload.action))
      throw new ApplicationError("BAD_REQUEST", "Invalid night action");

    const result = submitCommand<NightSubmitActionAckData | undefined>(
      room,
      "NIGHT_ABILITY",
      {
        type: "night:submitAction",
        playerId: socket.data.playerId,
        action: payload.action,
      },
    );
    if (result.ok) emitPrivate(socket, room, socket.data.playerId);

    ack(result);
  });
}
