import type { GameState } from "../../../types/game.js";

/** 공개할 내용이 없으면 공지 연출 없이 낮 투표를 시작한다. */
export function nextDayPhase(state: GameState): "DAY_ANNOUNCE" | "DAY" {
  const { wizardShieldNotice, infectionNotice, informantReveals, engineerDetections } =
    state.pendingDayEffects;

  return wizardShieldNotice ||
    infectionNotice ||
    informantReveals.length > 0 ||
    engineerDetections.length > 0
    ? "DAY_ANNOUNCE"
    : "DAY";
}
