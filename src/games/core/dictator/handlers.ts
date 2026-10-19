import type { GameState } from "../../../types/game.js";
import type { GameCmd } from "../../../types/game-engine.js";
import type { Ack } from "../../../types/socket.js";

/** 독재자 본인의 첫 유효 사격만 확정한다. 포기와 자기 사격은 불가하다. */
export function handleDictatorShoot(state: GameState, cmd: GameCmd): Ack {
  if (cmd.type !== "dictator:shoot") {
    return {
      ok: false,
      error: { code: "BAD_REQUEST", message: "Invalid command" },
    };
  }
  if (state.phase !== "DICTATOR") {
    return {
      ok: false,
      error: { code: "WRONG_PHASE", message: "Not in dictator phase" },
    };
  }
  if (!Object.hasOwn(state.players, cmd.playerId)) {
    return {
      ok: false,
      error: { code: "NOT_IN_GAME", message: "Player is not in game" },
    };
  }

  const dictator = state.dictator;

  if (!dictator) {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Dictator phase is not initialized" },
    };
  }
  if (dictator.shooterId !== cmd.playerId) {
    return {
      ok: false,
      error: { code: "NOT_SHOOTER", message: "Player is not the shooter" },
    };
  }
  if (!state.players[cmd.playerId].alive) {
    return {
      ok: false,
      error: { code: "NOT_ALIVE", message: "Player is not alive" },
    };
  }
  if (dictator.submitted) {
    return {
      ok: false,
      error: {
        code: "ABILITY_UNAVAILABLE",
        message: "Shot is already submitted",
      },
    };
  }
  if (
    typeof cmd.targetId !== "string" ||
    cmd.targetId === cmd.playerId ||
    !Object.hasOwn(state.players, cmd.targetId) ||
    !state.players[cmd.targetId].alive
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_TARGET",
        message: "Target must be another living player",
      },
    };
  }

  dictator.targetId = cmd.targetId;
  dictator.submitted = true;

  return { ok: true };
}
