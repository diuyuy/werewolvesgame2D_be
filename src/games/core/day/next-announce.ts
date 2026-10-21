import type { GameState } from "../../../types/game.js";
import { nextWithMayorSuccession } from "../mayor/succession.js";

/** 공지 → 필요한 시장 승계 → 낮 투표 순서로 진행한다. */
export function nextDayPhase(state: GameState): "DAY_ANNOUNCE" | "MAYOR_SUCCESSION" | "DAY" {
  const { wizardShieldNotice, infectionNotice, informantReveals, engineerDetections } =
    state.pendingDayEffects;

  return wizardShieldNotice ||
    infectionNotice ||
    informantReveals.length > 0 ||
    engineerDetections.length > 0
    ? "DAY_ANNOUNCE"
    : nextWithMayorSuccession(state, "DAY");
}
