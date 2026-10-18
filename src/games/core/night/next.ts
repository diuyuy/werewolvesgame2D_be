import type { PhaseDef } from "../../../types/engine.js";
import { isGameOver } from "../is-game-over.js";

export const nextNightResult: PhaseDef["next"] = (state) => {
	const hunterDied = state.lastNightResult?.deaths.some(
		(death) => death.roleAtDeath === "HUNTER",
	);

	if (hunterDied) return "HUNTER";
	if (isGameOver(state)) return "GAME_OVER";
	if (state.pendingDayEffects.dictatorId !== null) return "DICTATOR";
	return "DAY";
};
