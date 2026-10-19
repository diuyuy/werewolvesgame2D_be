import type { PhaseName } from "../../../types/engine.js";
import type { GameState } from "../../../types/game.js";
import { isGameOver } from "../is-game-over.js";

/** 독재자 사격 사망 처리가 확정된 뒤 낮 투표 전 흐름을 이어간다. */
export function nextDictatorResult(state: GameState): PhaseName {
	if (state.pendingHunterIds.length > 0) return "HUNTER";
	if (isGameOver(state)) return "GAME_OVER";

	return "DAY";
}
