import type { PhaseDef } from "../../../types/engine.js";
import { isGameOver } from "../is-game-over.js";

export const nextVoteResult: PhaseDef["next"] = (state) => {
	const killedId = state.lastVoteResult?.killedId;
	const killedPlayer = killedId ? state.players[killedId] : undefined;
	const killedRole = killedPlayer?.death?.roleAtDeath ?? killedPlayer?.role;

	if (killedRole === "HUNTER") return "HUNTER";
	if (isGameOver(state)) return "GAME_OVER";
	return "NIGHT";
};
