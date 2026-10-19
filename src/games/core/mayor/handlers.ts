import type { GameState } from "../../../types/game.js";
import type { GameCmd } from "../../../types/game-engine.js";
import type { Ack } from "../../../types/socket.js";

/** 선거 투표는 첫 성공 제출로 확정되며, 자기 자신도 선택할 수 있다. */
export function handleMayorVote(state: GameState, cmd: GameCmd): Ack {
  if (cmd.type !== "mayor:vote") {
    return {
      ok: false,
      error: { code: "BAD_REQUEST", message: "Invalid command" },
    };
  }
  if (state.phase !== "MAYOR_ELECTION") {
    return {
      ok: false,
      error: { code: "WRONG_PHASE", message: "Not in mayor election" },
    };
  }
  if (!Object.hasOwn(state.players, cmd.playerId)) {
    return {
      ok: false,
      error: { code: "NOT_IN_GAME", message: "Player is not in game" },
    };
  }
  if (!state.players[cmd.playerId].alive) {
    return {
      ok: false,
      error: { code: "NOT_ALIVE", message: "Player is not alive" },
    };
  }

  const election = state.mayorElection;
  if (!election) {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Mayor election is not initialized" },
    };
  }
  if (Object.hasOwn(election.votes, cmd.playerId)) {
    return {
      ok: false,
      error: { code: "ALREADY_VOTED", message: "Vote is already submitted" },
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

  election.votes = { ...election.votes, [cmd.playerId]: cmd.targetId };

  return { ok: true };
}
