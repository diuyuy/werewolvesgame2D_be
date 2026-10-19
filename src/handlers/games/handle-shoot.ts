import { ApplicationError } from "../../application/application-error.js";
import type {
  AckCallback,
  ShootPayload,
  TypedServerSocket,
} from "../../types/socket.js";
import { requirePayload, runGameHandler, submitCommand } from "./common.js";

function handleShoot(
  socket: TypedServerSocket,
  event: "hunter:shoot" | "dictator:shoot",
  payload: ShootPayload,
  ack: AckCallback,
): void {
  runGameHandler(socket, event, ack, (room) => {
    requirePayload(payload);

    if (payload.targetId !== null && typeof payload.targetId !== "string")
      throw new ApplicationError("BAD_REQUEST", "Invalid targetId");

    ack(
      submitCommand<void>(
        room,
        event === "hunter:shoot" ? "HUNTER" : "DICTATOR",
        {
          type: event,
          playerId: socket.data.playerId,
          targetId: payload.targetId,
        },
      ),
    );
  });
}

export function handleHunterShoot(
  socket: TypedServerSocket,
  payload: ShootPayload,
  ack: AckCallback,
): void {
  handleShoot(socket, "hunter:shoot", payload, ack);
}

export function handleDictatorShoot(
  socket: TypedServerSocket,
  payload: ShootPayload,
  ack: AckCallback,
): void {
  handleShoot(socket, "dictator:shoot", payload, ack);
}
