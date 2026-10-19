import type { GameState } from "../../../types/game.js";

export function onEnterDay(state: GameState): void {
	if (state.lastVoteResult?.day === state.day) {
		throw new Error("Day votes have already been resolved");
	}
	state.dayVote = { day: state.day, votes: {}, timerShortened: false };

	const revealedTargets = new Set(
		state.pendingDayEffects.informantReveals.map((reveal) => reveal.targetId),
	);
	const night = state.night;
	if (!night || night.day !== state.day) return;

	for (const player of Object.values(state.players)) {
		if (!Object.hasOwn(night.ability.actions, player.id)) continue;
		const action = night.ability.actions[player.id];
		if (
			player.ability?.role === "INFORMANT" &&
			action?.type === "INFORMANT_REVEAL" &&
			revealedTargets.has(action.targetId)
		) {
			player.ability.used = true;
		}
	}
}
