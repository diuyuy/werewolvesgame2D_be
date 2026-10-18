import type { GameState } from "../../types/game.js";

export const isGameOver = (state: GameState): boolean => {
	if (state.gameOver !== null) return true;

	const survivors = Object.values(state.players).filter((player) => player.alive);
	return (
		survivors.length > 0 &&
		(survivors.every((player) => player.team === "CITIZEN") ||
			survivors.every((player) => player.team === "WEREWOLF") ||
			(survivors.length === 1 && survivors[0]?.team === "INDEPENDENT"))
	);
};
