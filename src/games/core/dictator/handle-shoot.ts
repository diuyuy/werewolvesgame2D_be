import type { GameCmd } from "../../../types/engine.js";
import type { GameState } from "../../../types/game.js";
import type { Ack, ErrorCode } from "../../../types/socket.js";

function failure(
  code: ErrorCode,
  message: string,
): Extract<Ack, { ok: false }> {
  return { ok: false, error: { code, message } };
}

export function handleDictatorShoot(state: GameState, cmd: GameCmd): Ack<void> {
  if (cmd.type !== "dictator:shoot")
    return failure("BAD_REQUEST", "Invalid command");
  if (state.phase !== "DICTATOR")
    return failure("WRONG_PHASE", "Not in DICTATOR");
  if (!Object.hasOwn(state.players, cmd.playerId))
    return failure("NOT_IN_GAME", "Player is not in the game");

  const dictator = state.dictator;

  if (!dictator)
    return failure("PHASE_ENDED", "No dictator is accepting a shot");
  if (dictator.shooterId !== cmd.playerId)
    return failure("NOT_SHOOTER", "Player is not the current shooter");

  const shooter = state.players[cmd.playerId];

  if (!shooter.alive) return failure("NOT_ALIVE", "Shooter must be alive");
  if (shooter.role !== "DICTATOR")
    return failure("NO_ABILITY", "Shooter must be a dictator");
  if (dictator.submitted)
    return failure("ABILITY_UNAVAILABLE", "Shot is already confirmed");

  if (
    cmd.targetId !== null &&
    (typeof cmd.targetId !== "string" ||
      cmd.targetId === cmd.playerId ||
      !Object.hasOwn(state.players, cmd.targetId) ||
      !state.players[cmd.targetId].alive)
  ) {
    return failure("INVALID_TARGET", "Target must be another living player");
  }

  dictator.targetId = cmd.targetId;
  dictator.submitted = true;

  return { ok: true };
}
