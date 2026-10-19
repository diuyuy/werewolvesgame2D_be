import type { GameCmd } from "../../../types/engine.js";
import type { GameState } from "../../../types/game.js";
import type { Ack, ErrorCode } from "../../../types/socket.js";

function failure(
  code: ErrorCode,
  message: string,
): Extract<Ack, { ok: false }> {
  return { ok: false, error: { code, message } };
}

export function handleHunterShoot(state: GameState, cmd: GameCmd): Ack<void> {
  if (cmd.type !== "hunter:shoot")
    return failure("BAD_REQUEST", "Invalid command");
  if (state.phase !== "HUNTER") return failure("WRONG_PHASE", "Not in HUNTER");
  if (!Object.hasOwn(state.players, cmd.playerId))
    return failure("NOT_IN_GAME", "Player is not in the game");

  const hunter = state.hunter;

  if (!hunter) return failure("PHASE_ENDED", "No hunter is accepting a shot");

  if (hunter.shooterId !== cmd.playerId)
    return failure("NOT_SHOOTER", "Player is not the current shooter");

  if (hunter.submitted)
    return failure("ABILITY_UNAVAILABLE", "Shot is already confirmed");

  if (
    cmd.targetId !== null &&
    (typeof cmd.targetId !== "string" ||
      !Object.hasOwn(state.players, cmd.targetId) ||
      !state.players[cmd.targetId].alive)
  ) {
    return failure("INVALID_TARGET", "Target must be alive");
  }

  // 사냥꾼은 이미 사망했으며, 마취 여부와 무관하게 사격할 수 있다.
  hunter.targetId = cmd.targetId;
  hunter.submitted = true;

  return { ok: true };
}
