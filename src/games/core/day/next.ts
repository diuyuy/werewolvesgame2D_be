import type { PhaseDef } from "../../../types/game-engine.js";
import { nextWithMayorSuccession } from "../mayor/succession.js";

/** 낮 투표 사망 확정 이후의 상태를 기준으로 다음 페이즈를 결정한다. */
export const nextVoteResult: PhaseDef["next"] = (state) => {
  // 사냥꾼의 사망 시 사격을 먼저 보장하고, 사격 결과에서 종료를 판정한다.
  if (state.pendingHunterIds.length > 0) {
    return "HUNTER";
  }

  const survivors = Object.values(state.players).filter(
    (player) => player.alive,
  );

  // 독립 진영은 단독 생존해야 승리하며, 전원 사망은 무승부로 종료한다.
  if (
    survivors.length === 0 ||
    survivors.every((player) => player.team === "CITIZEN") ||
    survivors.every((player) => player.team === "WEREWOLF") ||
    (survivors.length === 1 && survivors[0]?.team === "INDEPENDENT")
  ) {
    return "GAME_OVER";
  }

  return nextWithMayorSuccession(state, "WOLF_VOTE");
};
