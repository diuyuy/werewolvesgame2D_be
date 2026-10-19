import type { GameState } from "../../../types/game.js";
import type { GameCmd } from "../../../types/game-engine.js";
import type { Ack } from "../../../types/socket.js";

/** 사망한 사냥꾼만 사격할 수 있으며, 첫 성공 제출로 확정한다. 마취는 무관하다. */
export function handleHunterShoot(state: GameState, cmd: GameCmd): Ack {
  if (cmd.type !== "hunter:shoot") {
    return {
      ok: false,
      error: { code: "BAD_REQUEST", message: "Invalid command" },
    };
  }
  if (state.phase !== "HUNTER") {
    return {
      ok: false,
      error: { code: "WRONG_PHASE", message: "Not in hunter phase" },
    };
  }
  if (!Object.hasOwn(state.players, cmd.playerId)) {
    return {
      ok: false,
      error: { code: "NOT_IN_GAME", message: "Player is not in game" },
    };
  }

  const hunter = state.hunter;

  if (!hunter) {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Hunter phase is not initialized" },
    };
  }
  if (hunter.shooterId !== cmd.playerId) {
    return {
      ok: false,
      error: { code: "NOT_SHOOTER", message: "Player is not the shooter" },
    };
  }
  if (hunter.submitted) {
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
    !Object.hasOwn(state.players, cmd.targetId) ||
    !state.players[cmd.targetId].alive
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_TARGET",
        message: "Target must be a living player",
      },
    };
  }

  hunter.targetId = cmd.targetId;
  hunter.submitted = true;

  return { ok: true };
}
