import type { DeathRecord, GameState } from "../../../types/game.js";
import { getDayVoteTally, requireDayVote } from "./votes.js";

export function onExitDay(state: GameState): void {
	if (state.lastVoteResult?.day === state.day) return;
	const dayVote = requireDayVote(state);
	const tally = getDayVoteTally(state);
	let highest = tally.skip;
	let killedId: string | null = null;

	for (const [targetId, votes] of Object.entries(tally.byTarget)) {
		if (votes > highest) {
			highest = votes;
			killedId = targetId;
		} else if (votes === highest) {
			killedId = null;
		}
	}
	if (highest <= tally.aliveCount / 2) killedId = null;

	state.lastVoteResult = {
		day: state.day,
		killedId,
		tally,
		votes: { ...dayVote.votes },
	};

	if (killedId !== null) {
		const target = state.players[killedId];
		const record: DeathRecord = {
			playerId: target.id,
			cause: "DAY_VOTE",
			day: state.day,
			phase: "DAY",
			teamAtDeath: target.team,
			roleAtDeath: target.role,
		};
		target.alive = false;
		target.death = record;
		state.deaths.push(record);
		if (state.mayorId === target.id) state.mayorId = null;
		if (target.role === "HUNTER" && !state.pendingHunterIds.includes(target.id)) {
			state.pendingHunterIds.push(target.id);
		}
	}

	state.pendingDayEffects.agitationVotes = {};
	state.pendingDayEffects.gamblerResults = {};
}
