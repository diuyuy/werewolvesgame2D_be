import type { PhaseName } from "../../../types/engine.js";
import type { GameState } from "../../../types/game.js";
import { isGameOver } from "../is-game-over.js";

/** 사격 사망 처리가 확정된 뒤 사냥꾼이 발동한 시점의 흐름으로 복귀한다. */
export function nextHunterResult(state: GameState): PhaseName {
  if (isGameOver(state)) return "GAME_OVER";

  // 이전 일차의 투표 결과는 남아 있을 수 있으므로 현재 일차인지 확인한다.
  if (state.lastVoteResult?.day === state.day) return "WOLF_VOTE";

  const hasPendingDictator = state.pendingDayEffects.dictatorIds.some(
    (playerId) => state.players[playerId]?.alive,
  );
  if (hasPendingDictator) return "DICTATOR";

  return "DAY";
}
