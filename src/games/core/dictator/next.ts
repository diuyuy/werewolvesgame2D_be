import type { PhaseDef } from "../../../types/engine.js";
import { isGameOver } from "../is-game-over.js";

export const nextDictatorResult: PhaseDef["next"] = (state) => {
	const targetId = state.dictator?.targetId;
	const target = targetId != null ? state.players[targetId] : undefined;
	const death = target?.death;
	const hunterDied =
		target?.alive === false &&
		death?.cause === "DICTATOR_SHOT" &&
		death.day === state.day &&
		death.roleAtDeath === "HUNTER";

	if (hunterDied) return "HUNTER";
	if (isGameOver(state)) return "GAME_OVER";
	return "DAY";
};
