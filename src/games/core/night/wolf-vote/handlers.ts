import type { GameState } from "../../../../types/game.js";
import type { GameCmd } from "../../../../types/game-engine.js";
import type { Ack } from "../../../../types/socket.js";
import { getEligibleWolfVoters, isLivingTarget } from "./eligible-voters.js";

/** 자신과 같은 편을 포함한 생존자에게 투표하며, 종료 전에는 변경할 수 있다. */
export function handleWolfVote(state: GameState, cmd: GameCmd): Ack {
  return handleWolfSelection(state, cmd, "night:wolfVote");
}

/** 제안은 최신 대상만 유지하며, 실제 투표나 완료 여부에 영향을 주지 않는다. */
export function handleWolfPropose(state: GameState, cmd: GameCmd): Ack {
  return handleWolfSelection(state, cmd, "night:wolfPropose");
}

function handleWolfSelection(
  state: GameState,
  cmd: GameCmd,
  type: "night:wolfVote" | "night:wolfPropose",
): Ack {
  if (
    cmd.type !== type ||
    (cmd.type !== "night:wolfVote" && cmd.type !== "night:wolfPropose")
  ) {
    return {
      ok: false,
      error: { code: "BAD_REQUEST", message: "Invalid command" },
    };
  }
  if (state.phase !== "WOLF_VOTE") {
    return {
      ok: false,
      error: { code: "WRONG_PHASE", message: "Not in wolf vote" },
    };
  }
  if (!Object.hasOwn(state.players, cmd.playerId)) {
    return {
      ok: false,
      error: { code: "NOT_IN_GAME", message: "Player is not in game" },
    };
  }
  const player = state.players[cmd.playerId];
  if (!player.alive) {
    return {
      ok: false,
      error: { code: "NOT_ALIVE", message: "Player is not alive" },
    };
  }
  const night = state.night;

  if (!night) {
    return {
      ok: false,
      error: { code: "INTERNAL", message: "Night is not initialized" },
    };
  }
  if (night.wolfVote.resolved) {
    return {
      ok: false,
      error: { code: "PHASE_ENDED", message: "Wolf vote is already resolved" },
    };
  }
  if (player.team !== "WEREWOLF" && player.role !== "WHITE_WOLF") {
    return {
      ok: false,
      error: { code: "BAD_REQUEST", message: "Player cannot vote as a wolf" },
    };
  }
  if (
    !getEligibleWolfVoters(state).some((voter) => voter.id === cmd.playerId)
  ) {
    return {
      ok: false,
      error: { code: "SEDATED", message: "Player is sedated tonight" },
    };
  }
  if (!isLivingTarget(state, cmd.targetId)) {
    return {
      ok: false,
      error: {
        code: "INVALID_TARGET",
        message: "Target must be a living player",
      },
    };
  }

  const field = cmd.type === "night:wolfPropose" ? "proposals" : "votes";
  night.wolfVote[field] = {
    ...night.wolfVote[field],
    [cmd.playerId]: cmd.targetId,
  };

  return { ok: true };
}
