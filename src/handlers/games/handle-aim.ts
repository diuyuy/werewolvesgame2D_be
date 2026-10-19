import { ApplicationError } from "../../application/application-error.js";
import type {
  AckCallback,
  AimPayload,
  TypedServerSocket,
} from "../../types/socket.js";
import { requirePayload, runGameHandler } from "./common.js";

function handleAim(
  socket: TypedServerSocket,
  event: "hunter:aim" | "dictator:aim",
  payload: AimPayload,
  ack: AckCallback,
): void {
  runGameHandler(socket, event, ack, (room) => {
    requirePayload(payload);
    if (payload.targetId !== null && typeof payload.targetId !== "string")
      throw new ApplicationError("BAD_REQUEST", "Invalid targetId");

    const { state } = room;
    const phase = event === "hunter:aim" ? "HUNTER" : "DICTATOR";
    if (state.phase === "LOBBY")
      throw new ApplicationError("NOT_IN_GAME", "Game has not started");
    if (state.phase !== phase)
      throw new ApplicationError(
        "WRONG_PHASE",
        "Action is not allowed in this phase",
      );
    if (state.phaseEndsAt !== null && Date.now() >= state.phaseEndsAt)
      throw new ApplicationError("PHASE_ENDED", "Phase has ended");

    const shooterId = socket.data.playerId;
    if (!Object.hasOwn(state.players, shooterId))
      throw new ApplicationError("NOT_IN_GAME", "Player is not in game");

    const shooter = phase === "HUNTER" ? state.hunter : state.dictator;
    if (!shooter)
      throw new ApplicationError("INTERNAL", "Shooting phase is not initialized");
    if (shooter.shooterId !== shooterId)
      throw new ApplicationError("NOT_SHOOTER", "Player is not the shooter");
    if (phase === "DICTATOR" && !state.players[shooterId].alive)
      throw new ApplicationError("NOT_ALIVE", "Player is not alive");
    if (shooter.submitted)
      throw new ApplicationError(
        "ABILITY_UNAVAILABLE",
        "Shot is already submitted",
      );

    const { targetId } = payload;
    if (
      targetId !== null &&
      (!Object.hasOwn(state.players, targetId) ||
        !state.players[targetId].alive ||
        (phase === "DICTATOR" && targetId === shooterId))
    )
      throw new ApplicationError(
        "INVALID_TARGET",
        phase === "DICTATOR"
          ? "Target must be another living player"
          : "Target must be a living player",
      );

    socket.nsp.to(state.roomId).emit("shooter:aim", {
      phase,
      shooterId,
      targetId,
    });
    ack({ ok: true });
  });
}

export function handleHunterAim(
  socket: TypedServerSocket,
  payload: AimPayload,
  ack: AckCallback,
): void {
  handleAim(socket, "hunter:aim", payload, ack);
}

export function handleDictatorAim(
  socket: TypedServerSocket,
  payload: AimPayload,
  ack: AckCallback,
): void {
  handleAim(socket, "dictator:aim", payload, ack);
}
