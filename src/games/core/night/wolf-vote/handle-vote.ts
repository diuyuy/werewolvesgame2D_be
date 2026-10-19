import type { GameCmd } from "../../../../types/engine.js";
import type { GameState } from "../../../../types/game.js";
import type { Ack } from "../../../../types/socket.js";
import { isWolf, requireNight } from "./voters.js";

export function handleWolfVote(state: GameState, cmd: GameCmd): Ack<void> {
  const night = requireNight(state);

  if (cmd.type !== "night:wolfVote") {
    return {
      ok: false,
      error: { code: "BAD_REQUEST", message: "Invalid command" },
    };
  }
  if (state.phase !== "WOLF_VOTE") {
    return {
      ok: false,
      error: { code: "WRONG_PHASE", message: "Not in WOLF_VOTE" },
    };
  }
  if (night.wolfVote.resolved) {
    return {
      ok: false,
      error: { code: "PHASE_ENDED", message: "Wolf vote has ended" },
    };
  }
  if (!Object.hasOwn(state.players, cmd.playerId)) {
    return {
      ok: false,
      error: { code: "NOT_IN_GAME", message: "Player is not in the game" },
    };
  }

  const player = state.players[cmd.playerId];

  if (!player.alive) {
    return {
      ok: false,
      error: { code: "NOT_ALIVE", message: "Player is not alive" },
    };
  }
  if (!isWolf(player)) {
    return {
      ok: false,
      error: { code: "BAD_REQUEST", message: "Only wolves can vote" },
    };
  }
  if (night.sedatedIds.includes(player.id)) {
    return {
      ok: false,
      error: { code: "SEDATED", message: "Sedated players cannot vote" },
    };
  }

  if (
    !Object.hasOwn(state.players, cmd.targetId) ||
    !state.players[cmd.targetId].alive
  ) {
    return {
      ok: false,
      error: { code: "INVALID_TARGET", message: "Target must be alive" },
    };
  }

  // 전원 제출 후의 유예 시간에도 투표 변경을 허용한다.
  night.wolfVote.votes[player.id] = cmd.targetId;

  return { ok: true };
}
