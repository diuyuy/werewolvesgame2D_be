import type { PhaseDef } from "../../../types/engine.js";
import { isGameOver } from "../is-game-over.js";

export const nextHunterResult: PhaseDef["next"] = (state) => {
	if (isGameOver(state)) return "GAME_OVER";

	const hunter = state.hunter
		? state.players[state.hunter.shooterId]
		: undefined;
	const deathCause = hunter?.death?.cause;

	if (deathCause === "DAY_VOTE") return "NIGHT";
	if (deathCause === "DICTATOR_SHOT") return "DAY";

	const dictatorId = state.pendingDayEffects.dictatorId;
	const dictator = dictatorId !== null ? state.players[dictatorId] : undefined;
	if (dictator?.alive && dictator.role === "DICTATOR") return "DICTATOR";

	return "DAY";
};
