import type { PhaseDef } from "../../../types/game-engine.js";
import { nextDayPhase } from "../day/next-announce.js";

/** 밤 사망·감염 확정 이후의 상태를 기준으로 다음 페이즈를 결정한다. */
export const nextNightResult: PhaseDef["next"] = (state) => {
  // 사냥꾼의 사망 시 사격을 먼저 보장하고, 사격 결과에서 종료를 판정한다.
  if (state.pendingHunterIds.length > 0) {
    return "HUNTER";
  }

  const survivors = Object.values(state.players).filter(
    (player) => player.alive,
  );

  // 독립 진영은 같은 진영끼리 남아도 승리하지 않으며, 단독 생존해야 한다.
  // 전원 사망도 승자 없이 게임을 종료한다.
  if (
    survivors.length === 0 ||
    survivors.every((player) => player.team === "CITIZEN") ||
    survivors.every((player) => player.team === "WEREWOLF") ||
    (survivors.length === 1 && survivors[0]?.team === "INDEPENDENT")
  ) {
    return "GAME_OVER";
  }

  const dictatorId = state.pendingDayEffects.dictatorId;

  if (dictatorId !== null && state.players[dictatorId]?.alive) {
    return "DICTATOR";
  }

  return nextDayPhase(state);
};
