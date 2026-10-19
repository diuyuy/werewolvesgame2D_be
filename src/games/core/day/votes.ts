import type {
	DayState,
	GameState,
	VoteChoice,
	VoteTally,
} from "../../../types/game.js";

export function requireDayVote(state: GameState): DayState {
	if (!state.dayVote || state.dayVote.day !== state.day) {
		throw new Error("Day vote is not initialized for the current day");
	}
	return state.dayVote;
}

export function isValidDayChoice(
	state: GameState,
	choice: unknown,
): choice is VoteChoice {
	return (
		typeof choice === "string" &&
		(choice === "SKIP" ||
			(Object.hasOwn(state.players, choice) && state.players[choice].alive))
	);
}

/** 접속 여부, 마취 및 룰렛 결과와 무관하게 모든 생존자의 제출을 센다. */
export function checkDayVoteComplete(state: GameState): boolean {
	const dayVote = requireDayVote(state);
	const voters = Object.values(state.players).filter((player) => player.alive);
	if (voters.length < 2) return false;

	const submittedCount = voters.filter(
		(player) =>
			Object.hasOwn(dayVote.votes, player.id) &&
			isValidDayChoice(state, dayVote.votes[player.id]),
	).length;
	return submittedCount >= voters.length - 1;
}

/** 개별 투표 대상을 포함하지 않는 실시간 표시·종료 처리 공용 집계. */
export function getDayVoteTally(state: GameState): VoteTally {
	const dayVote = requireDayVote(state);
	const voters = Object.values(state.players).filter((player) => player.alive);
	const { agitationVotes, gamblerResults } = state.pendingDayEffects;
	const tally: VoteTally = {
		byTarget: Object.fromEntries(
			voters.map((player) => [
				player.id,
				Object.hasOwn(agitationVotes, player.id) ? agitationVotes[player.id] : 0,
			]),
		),
		skip: 0,
		aliveCount: voters.length,
	};

	for (const player of voters) {
		if (!Object.hasOwn(dayVote.votes, player.id)) continue;
		const choice = dayVote.votes[player.id];
		if (!isValidDayChoice(state, choice)) continue;

		const base = Object.hasOwn(gamblerResults, player.id)
			? gamblerResults[player.id]
			: 1;
		const weight = base * (state.mayorId === player.id ? 1.5 : 1);
		if (choice === "SKIP") tally.skip += weight;
		else tally.byTarget[choice] += weight;
	}

	return tally;
}
