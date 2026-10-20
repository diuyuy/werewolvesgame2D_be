import type { PhaseDef } from "../../../types/game-engine.js";
import { nextDayPhase } from "../day/next-announce.js";
import { nextVoteResult } from "../day/next.js";
import { nextNightResult } from "../night/next.js";

/** 사냥꾼 사격 결과 확정 후, 사격이 시작된 밤/낮의 진행을 이어간다. */
export const nextHunterResult: PhaseDef["next"] = (state, reason) => {
  // 같은 day의 낮 투표 결과가 있으면 낮 투표에서 이어진 사격이다.
  if (state.lastVoteResult?.day === state.day) {
    return nextVoteResult(state, reason);
  }

  const next = nextNightResult(state, reason);

  // 독재자 사격으로 사망한 사냥꾼의 사격 이후에는 독재자를 재진입하지 않는다.
  if (next === "DICTATOR" && state.dictator !== null) {
    return nextDayPhase(state);
  }

  return next;
};
