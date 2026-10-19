import type { PhaseName } from "../../../types/engine.js";
import type { GameState } from "../../../types/game.js";
import { isGameOver } from "../is-game-over.js";

/** 투표 사망 처리가 확정된 상태에서 다음 페이즈를 결정한다. */
export function nextVoteResult(state: GameState): PhaseName {
  // 사냥꾼의 사격으로 승패가 바뀔 수 있으므로 사격을 먼저 처리한다.
  if (state.pendingHunterIds.length > 0) return "HUNTER";

  if (isGameOver(state)) return "GAME_OVER";

  return "WOLF_VOTE";
}
